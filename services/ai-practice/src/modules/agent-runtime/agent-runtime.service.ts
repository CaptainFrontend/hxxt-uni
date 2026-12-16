import { AppError, ErrorCode } from '../../common/errors.js';
import type { AgentRuntimeRepository } from './agent-runtime.repository.js';
import type {
  AgentApproval,
  AgentDefinition,
  AgentPromptVersion,
  AgentStatus,
  AgentTask,
  AgentTaskStep,
  AgentWorkflowDefinition,
  DagWorkflowNode,
  RunAgentTaskInput,
  RunAgentTaskResult,
} from './agent-runtime.types.js';

const DEFAULT_MAX_STEPS = 20;

export function buildDagTopologicalWaves(nodes: DagWorkflowNode[]): DagWorkflowNode[][] {
  const nodeMap = new Map<string, DagWorkflowNode>();
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const node of nodes) {
    if (nodeMap.has(node.nodeKey)) {
      throw new AppError(`工作流存在重复节点: ${node.nodeKey}`, ErrorCode.BAD_REQUEST, 400);
    }
    nodeMap.set(node.nodeKey, node);
    inDegree.set(node.nodeKey, 0);
    adjacency.set(node.nodeKey, []);
  }

  for (const node of nodes) {
    for (const dep of node.dependsOn ?? []) {
      if (!nodeMap.has(dep)) {
        throw new AppError(
          `节点 ${node.nodeKey} 依赖不存在的节点 ${dep}`,
          ErrorCode.BAD_REQUEST,
          400,
        );
      }
      adjacency.get(dep)?.push(node.nodeKey);
      inDegree.set(node.nodeKey, (inDegree.get(node.nodeKey) ?? 0) + 1);
    }
  }

  const waves: DagWorkflowNode[][] = [];
  let visitedCount = 0;

  while (visitedCount < nodes.length) {
    const waveKeys: string[] = [];
    for (const [key, deg] of inDegree.entries()) {
      if (deg === 0) {
        waveKeys.push(key);
      }
    }
    if (waveKeys.length === 0) {
      throw new AppError(
        '检测到工作流存在环依赖（禁止无限循环），请修正 DAG 定义',
        ErrorCode.BAD_REQUEST,
        400,
      );
    }

    const waveNodes: DagWorkflowNode[] = [];
    for (const key of waveKeys) {
      inDegree.set(key, -1);
      visitedCount += 1;
      const n = nodeMap.get(key);
      if (n) {
        waveNodes.push(n);
      }
      for (const next of adjacency.get(key) ?? []) {
        inDegree.set(next, (inDegree.get(next) ?? 1) - 1);
      }
    }
    waves.push(waveNodes);
  }

  return waves;
}

export class AgentRuntimeService {
  public constructor(private readonly repo: AgentRuntimeRepository) {}

  public async listAgents(): Promise<AgentDefinition[]> {
    return this.repo.listAgents();
  }

  public async registerAgent(input: {
    code: string;
    name: string;
    status?: AgentStatus;
    configJson?: Record<string, unknown>;
  }): Promise<AgentDefinition> {
    return this.repo.upsertAgent(input);
  }

  public async createPromptVersion(
    agentCode: string,
    promptContent: string,
  ): Promise<AgentPromptVersion> {
    const agent = await this.repo.findAgentByCode(agentCode);
    if (!agent) {
      throw new AppError(`未找到 Agent: ${agentCode}`, ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.createPromptVersion({
      agentId: agent.id,
      promptContent,
      status: 'ACTIVE',
    });
  }

  public async createWorkflow(input: {
    name: string;
    nodes: DagWorkflowNode[];
  }): Promise<AgentWorkflowDefinition> {
    if (input.nodes.length === 0) {
      throw new AppError('工作流节点不能为空', ErrorCode.BAD_REQUEST, 400);
    }
    // 校验 DAG 无环
    buildDagTopologicalWaves(input.nodes);
    return this.repo.createWorkflow(input);
  }

  public async getTaskDetail(
    tenantId: number,
    taskId: number,
  ): Promise<{ task: AgentTask; steps: AgentTaskStep[] }> {
    const task = await this.repo.findTaskById(tenantId, taskId);
    if (!task) {
      throw new AppError('Agent 任务不存在或无权访问', ErrorCode.NOT_FOUND, 404);
    }
    const steps = await this.repo.listTaskSteps(task.id);
    return { task, steps };
  }

  public async runWorkflowTask(input: RunAgentTaskInput): Promise<RunAgentTaskResult> {
    const workflow = await this.repo.findWorkflowById(input.workflowId);
    if (!workflow) {
      throw new AppError('工作流不存在', ErrorCode.NOT_FOUND, 404);
    }

    const maxSteps = input.maxSteps ?? DEFAULT_MAX_STEPS;
    if (workflow.nodes.length > maxSteps) {
      throw new AppError(
        `工作流节点数 (${workflow.nodes.length}) 超过最大步骤预算 (${maxSteps})`,
        ErrorCode.BAD_REQUEST,
        400,
      );
    }

    const waves = buildDagTopologicalWaves(workflow.nodes);
    const task = await this.repo.createTask({
      tenantId: input.tenantId,
      userId: input.userId,
      workflowId: workflow.id,
      traceId: input.traceId,
      inputJson: input.input,
    });

    const nodeOutputs: Record<string, Record<string, unknown>> = {};
    const steps: AgentTaskStep[] = [];
    let stepNo = 0;

    try {
      for (const wave of waves) {
        // 检查该波次是否含人工审批门禁
        const approvalNode = wave.find((n) => n.nodeType === 'approval');
        if (approvalNode) {
          stepNo += 1;
          const approval = await this.repo.createApproval({
            taskId: task.id,
            nodeKey: approvalNode.nodeKey,
            approvalType: approvalNode.approvalType ?? 'HUMAN_REVIEW',
          });
          const step = await this.repo.appendTaskStep({
            taskId: task.id,
            agentId: 0,
            nodeKey: approvalNode.nodeKey,
            stepNo,
            status: 'WAITING_APPROVAL',
            inputJson: { previousOutputs: nodeOutputs },
            outputJson: { approvalId: approval.id, status: approval.status },
          });
          steps.push(step);
          await this.repo.updateTask(task.id, 'WAITING_APPROVAL', {
            partialOutputs: nodeOutputs,
            pendingApprovalId: approval.id,
          });
          return {
            task: { ...task, status: 'WAITING_APPROVAL' },
            steps,
            pendingApproval: approval,
          };
        }

        // 同波次无依赖节点并行执行
        const waveResults = await Promise.all(
          wave.map(async (node) => {
            const currentStepNo = ++stepNo;
            return this.executeNode(
              task.id,
              currentStepNo,
              node,
              input.input,
              nodeOutputs,
              input.userPermissions,
            );
          }),
        );

        for (const res of waveResults) {
          steps.push(res.step);
          nodeOutputs[res.nodeKey] = res.output;
        }
      }

      const finalOutput = {
        traceId: input.traceId,
        nodes: nodeOutputs,
      };
      await this.repo.updateTask(task.id, 'SUCCEEDED', finalOutput);
      return {
        task: { ...task, status: 'SUCCEEDED', outputJson: finalOutput },
        steps,
        pendingApproval: null,
      };
    } catch (err) {
      await this.repo.updateTask(task.id, 'FAILED', {
        error: err instanceof Error ? err.message : 'unknown error',
        partialOutputs: nodeOutputs,
      });
      throw err;
    }
  }

  public async decideApproval(input: {
    tenantId: number;
    approvalId: number;
    approverId: number;
    decision: 'APPROVED' | 'REJECTED';
    comment: string;
  }): Promise<{ approval: AgentApproval; taskStatus: string }> {
    const approval = await this.repo.findApprovalById(input.approvalId);
    if (!approval) {
      throw new AppError('审批记录不存在', ErrorCode.NOT_FOUND, 404);
    }
    const task = await this.repo.findTaskById(input.tenantId, approval.taskId);
    if (!task) {
      throw new AppError('审批关联任务不存在或跨租户越权', ErrorCode.FORBIDDEN, 403);
    }

    const updated = await this.repo.decideApproval({
      approvalId: approval.id,
      status: input.decision,
      approverId: input.approverId,
      comment: input.comment,
    });

    const nextTaskStatus = input.decision === 'APPROVED' ? 'SUCCEEDED' : 'REJECTED';
    await this.repo.updateTask(task.id, nextTaskStatus, {
      ...(task.outputJson ?? {}),
      approvalDecision: input.decision,
      approvalComment: input.comment,
    });

    return {
      approval: updated,
      taskStatus: nextTaskStatus,
    };
  }

  private async executeNode(
    taskId: number,
    stepNo: number,
    node: DagWorkflowNode,
    rootInput: Record<string, unknown>,
    previousOutputs: Record<string, Record<string, unknown>>,
    userPermissions: string[],
  ): Promise<{ nodeKey: string; step: AgentTaskStep; output: Record<string, unknown> }> {
    if (node.nodeType === 'tool') {
      const toolCode = node.toolCode ?? '';
      const tool = await this.repo.findToolByCode(toolCode);
      if (!tool) {
        throw new AppError(`未注册的工具: ${toolCode}`, ErrorCode.NOT_FOUND, 404);
      }

      // 最小权限校验：工具调用必须命中调用方的权限范围
      if (!userPermissions.includes(tool.permissionScope)) {
        await this.repo.recordToolCall({
          taskId,
          toolId: tool.id,
          argumentsJson: rootInput,
          resultJson: { deniedReason: `Missing permission ${tool.permissionScope}` },
          status: 'DENIED',
        });
        throw new AppError(
          `工具 ${tool.toolCode} 权限不足，需要 ${tool.permissionScope}`,
          ErrorCode.FORBIDDEN,
          403,
        );
      }

      const output = this.runBuiltInTool(tool.toolCode, rootInput, node.config ?? {});
      await this.repo.recordToolCall({
        taskId,
        toolId: tool.id,
        argumentsJson: rootInput,
        resultJson: output,
        status: 'SUCCEEDED',
      });
      const step = await this.repo.appendTaskStep({
        taskId,
        agentId: 0,
        nodeKey: node.nodeKey,
        stepNo,
        status: 'SUCCEEDED',
        inputJson: { toolCode, rootInput },
        outputJson: output,
      });
      return { nodeKey: node.nodeKey, step, output };
    }

    const agentCode = node.agentCode ?? 'orchestrator';
    const agent = await this.repo.findAgentByCode(agentCode);
    if (!agent || agent.status !== 'ACTIVE') {
      throw new AppError(`Agent 不可用: ${agentCode}`, ErrorCode.BAD_REQUEST, 400);
    }

    const output = this.runBuiltInAgent(agent.code, rootInput, previousOutputs);
    const step = await this.repo.appendTaskStep({
      taskId,
      agentId: agent.id,
      nodeKey: node.nodeKey,
      stepNo,
      status: 'SUCCEEDED',
      inputJson: { agentCode: agent.code, rootInput },
      outputJson: output,
    });
    return { nodeKey: node.nodeKey, step, output };
  }

  private runBuiltInTool(
    toolCode: string,
    input: Record<string, unknown>,
    config: Record<string, unknown>,
  ): Record<string, unknown> {
    if (toolCode === 'knowledge_search') {
      return {
        tool: 'knowledge_search',
        query: String(input.query ?? config.query ?? ''),
        hits: [{ source: '汇贤教学规范库', snippet: '先共情学生情绪，再明确课堂边界与规则。' }],
      };
    }
    if (toolCode === 'practice_score_eval') {
      return {
        tool: 'practice_score_eval',
        suggestedScore: 86,
        evidenceChecked: true,
      };
    }
    return { tool: toolCode, executed: true };
  }

  private runBuiltInAgent(
    agentCode: string,
    rootInput: Record<string, unknown>,
    previousOutputs: Record<string, Record<string, unknown>>,
  ): Record<string, unknown> {
    if (agentCode === 'knowledge') {
      return {
        agent: 'knowledge',
        summary: '已检索汇贤课程与教学知识库，提取核心教学策略。',
        contextKeys: Object.keys(previousOutputs),
      };
    }
    if (agentCode === 'evaluator') {
      return {
        agent: 'evaluator',
        totalScore: 85,
        dimensions: ['专业知识', '沟通表达', '应变处理'],
        evidenceGrounded: true,
      };
    }
    if (agentCode === 'reviewer') {
      return {
        agent: 'reviewer',
        safetyPassed: true,
        factChecked: true,
        upstreamNodes: Object.keys(previousOutputs),
      };
    }
    return {
      agent: agentCode,
      plan: 'orchestrated',
      topic: String(rootInput.topic ?? rootInput.query ?? 'general'),
    };
  }
}
