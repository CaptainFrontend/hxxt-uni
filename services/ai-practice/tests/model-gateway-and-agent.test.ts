import { describe, expect, it } from 'vitest';
import type { AgentRuntimeRepository } from '../src/modules/agent-runtime/agent-runtime.repository.js';
import {
  AgentRuntimeService,
  buildDagTopologicalWaves,
} from '../src/modules/agent-runtime/agent-runtime.service.js';
import type {
  AgentApproval,
  AgentApprovalStatus,
  AgentDefinition,
  AgentPromptVersion,
  AgentStatus,
  AgentTask,
  AgentTaskStatus,
  AgentTaskStep,
  AgentToolDefinition,
  AgentWorkflowDefinition,
  DagWorkflowNode,
} from '../src/modules/agent-runtime/agent-runtime.types.js';
import type { ModelGatewayRepository } from '../src/modules/model-gateway/model-gateway.repository.js';
import { ModelGatewayService } from '../src/modules/model-gateway/model-gateway.service.js';
import type {
  DataClassification,
  ModelRouteRule,
  ModelTaskType,
  ModelUsageSummary,
  RegisteredModel,
} from '../src/modules/model-gateway/model-gateway.types.js';
import type {
  LlmCompletionRequest,
  LlmCompletionResult,
  LlmProvider,
  LlmStreamChunk,
} from '../src/providers/llm/llm.interface.js';
import { LlmProviderRegistry } from '../src/providers/llm/llm-registry.js';

class StubLlmProvider implements LlmProvider {
  public constructor(
    public readonly providerName: string,
    public readonly defaultModel: string,
    private readonly shouldFail = false,
  ) {}

  public async complete(request: LlmCompletionRequest): Promise<LlmCompletionResult> {
    if (this.shouldFail) {
      throw new Error(`${this.providerName} unavailable`);
    }
    return {
      content: `[${this.providerName}] reply to ${request.messages[0]?.content ?? ''}`,
      usage: { inputTokens: 120, outputTokens: 80, totalTokens: 200 },
      provider: this.providerName,
      model: request.model ?? this.defaultModel,
      traceId: request.traceId ?? 'tr-stub',
      latencyMs: 25,
    };
  }

  public async *stream(): AsyncIterable<LlmStreamChunk> {
    yield { type: 'done' };
  }
}

class InMemoryModelGatewayRepo implements ModelGatewayRepository {
  private seq = 1;
  private readonly routes: ModelRouteRule[] = [
    {
      id: 1,
      taskType: 'chat',
      dataLevel: 'sensitive',
      modelId: 1,
      modelCode: 'private-qwen2.5-14b',
      providerCode: 'private-vllm',
      providerType: 'private',
      priority: 10,
      fallbackPolicy: 'PRIVATE_ONLY',
      enabled: true,
    },
    {
      id: 2,
      taskType: 'chat',
      dataLevel: 'internal',
      modelId: 2,
      modelCode: 'qwen-plus',
      providerCode: 'qwen',
      providerType: 'cloud',
      priority: 10,
      fallbackPolicy: 'ALLOW_CLOUD',
      enabled: true,
    },
  ];
  public readonly requests: Array<{ status: string; modelId: number }> = [];

  public async listModels(): Promise<RegisteredModel[]> {
    return [];
  }

  public async findRoutes(
    taskType: ModelTaskType,
    dataLevel: DataClassification,
  ): Promise<ModelRouteRule[]> {
    return this.routes.filter((r) => r.taskType === taskType && r.dataLevel === dataLevel);
  }

  public async createRoute(): Promise<number> {
    return this.seq++;
  }

  public async recordRequest(input: {
    tenantId: number;
    userId: number;
    traceId: string;
    taskType: ModelTaskType;
    dataLevel: DataClassification;
    modelId: number;
    latencyMs: number;
    status: 'SUCCEEDED' | 'FAILED' | 'BLOCKED';
    errorCode?: string;
  }): Promise<number> {
    this.requests.push({ status: input.status, modelId: input.modelId });
    return this.seq++;
  }

  public async recordUsage(): Promise<void> {}

  public async summarizeUsage(): Promise<ModelUsageSummary> {
    return {
      totalRequests: this.requests.length,
      succeededRequests: this.requests.filter((r) => r.status === 'SUCCEEDED').length,
      blockedRequests: this.requests.filter((r) => r.status === 'BLOCKED').length,
      totalInputUnits: 0,
      totalOutputUnits: 0,
      totalCostAmount: 0,
    };
  }
}

class InMemoryAgentRepo implements AgentRuntimeRepository {
  private seq = 1;
  private readonly agents = new Map<string, AgentDefinition>([
    [
      'orchestrator',
      { id: 1, code: 'orchestrator', name: '主控', version: 1, status: 'ACTIVE', configJson: null },
    ],
    [
      'knowledge',
      { id: 2, code: 'knowledge', name: '知识', version: 1, status: 'ACTIVE', configJson: null },
    ],
    [
      'evaluator',
      { id: 3, code: 'evaluator', name: '评分', version: 1, status: 'ACTIVE', configJson: null },
    ],
    [
      'reviewer',
      { id: 4, code: 'reviewer', name: '审核', version: 1, status: 'ACTIVE', configJson: null },
    ],
  ]);
  private readonly tools = new Map<string, AgentToolDefinition>([
    [
      'knowledge_search',
      {
        id: 1,
        toolCode: 'knowledge_search',
        name: '知识检索',
        inputSchema: null,
        permissionScope: 'practice:session:use',
        status: 1,
      },
    ],
    [
      'tenant_admin_export',
      {
        id: 2,
        toolCode: 'tenant_admin_export',
        name: '导出',
        inputSchema: null,
        permissionScope: 'iam:org:manage',
        status: 1,
      },
    ],
  ]);
  private readonly workflows = new Map<number, AgentWorkflowDefinition>();
  private readonly tasks = new Map<number, AgentTask>();
  private readonly steps = new Map<number, AgentTaskStep[]>();
  private readonly approvals = new Map<number, AgentApproval>();
  public readonly toolCalls: Array<{ toolId: number; status: string }> = [];

  public async listAgents(): Promise<AgentDefinition[]> {
    return Array.from(this.agents.values());
  }

  public async findAgentByCode(code: string): Promise<AgentDefinition | null> {
    return this.agents.get(code) ?? null;
  }

  public async upsertAgent(input: {
    code: string;
    name: string;
    status?: AgentStatus;
    configJson?: Record<string, unknown>;
  }): Promise<AgentDefinition> {
    const def: AgentDefinition = {
      id: this.seq++,
      code: input.code,
      name: input.name,
      version: 1,
      status: input.status ?? 'ACTIVE',
      configJson: input.configJson ?? null,
    };
    this.agents.set(def.code, def);
    return def;
  }

  public async createPromptVersion(input: {
    agentId: number;
    promptContent: string;
    status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  }): Promise<AgentPromptVersion> {
    return {
      id: this.seq++,
      agentId: input.agentId,
      version: 1,
      promptContent: input.promptContent,
      status: input.status ?? 'ACTIVE',
    };
  }

  public async findToolByCode(toolCode: string): Promise<AgentToolDefinition | null> {
    return this.tools.get(toolCode) ?? null;
  }

  public async recordToolCall(input: {
    taskId: number;
    toolId: number;
    argumentsJson: Record<string, unknown>;
    resultJson: Record<string, unknown>;
    status: 'SUCCEEDED' | 'DENIED' | 'FAILED';
  }): Promise<void> {
    this.toolCalls.push({ toolId: input.toolId, status: input.status });
  }

  public async createWorkflow(input: {
    name: string;
    nodes: DagWorkflowNode[];
  }): Promise<AgentWorkflowDefinition> {
    const wf: AgentWorkflowDefinition = {
      id: this.seq++,
      name: input.name,
      version: 1,
      nodes: input.nodes,
      status: 'ACTIVE',
    };
    this.workflows.set(wf.id, wf);
    return wf;
  }

  public async findWorkflowById(workflowId: number): Promise<AgentWorkflowDefinition | null> {
    return this.workflows.get(workflowId) ?? null;
  }

  public async createTask(input: {
    tenantId: number;
    userId: number;
    workflowId: number;
    traceId: string;
    inputJson: Record<string, unknown>;
  }): Promise<AgentTask> {
    const task: AgentTask = {
      id: this.seq++,
      tenantId: input.tenantId,
      userId: input.userId,
      workflowId: input.workflowId,
      status: 'RUNNING',
      traceId: input.traceId,
      inputJson: input.inputJson,
      outputJson: null,
      createdAt: new Date().toISOString(),
    };
    this.tasks.set(task.id, task);
    this.steps.set(task.id, []);
    return task;
  }

  public async findTaskById(tenantId: number, taskId: number): Promise<AgentTask | null> {
    const t = this.tasks.get(taskId);
    return t && t.tenantId === tenantId ? t : null;
  }

  public async updateTask(
    taskId: number,
    status: AgentTaskStatus,
    outputJson?: Record<string, unknown> | null,
  ): Promise<void> {
    const t = this.tasks.get(taskId);
    if (t) {
      t.status = status;
      t.outputJson = outputJson ?? null;
    }
  }

  public async appendTaskStep(input: {
    taskId: number;
    agentId: number;
    nodeKey: string;
    stepNo: number;
    status: 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'WAITING_APPROVAL';
    inputJson: Record<string, unknown>;
    outputJson: Record<string, unknown>;
  }): Promise<AgentTaskStep> {
    const step: AgentTaskStep = {
      id: this.seq++,
      ...input,
    };
    this.steps.get(input.taskId)?.push(step);
    return step;
  }

  public async listTaskSteps(taskId: number): Promise<AgentTaskStep[]> {
    return this.steps.get(taskId) ?? [];
  }

  public async createApproval(input: {
    taskId: number;
    nodeKey: string;
    approvalType: string;
  }): Promise<AgentApproval> {
    const approval: AgentApproval = {
      id: this.seq++,
      taskId: input.taskId,
      nodeKey: input.nodeKey,
      approvalType: input.approvalType,
      status: 'PENDING',
      approverId: 0,
      comment: '',
    };
    this.approvals.set(approval.id, approval);
    return approval;
  }

  public async findApprovalById(approvalId: number): Promise<AgentApproval | null> {
    return this.approvals.get(approvalId) ?? null;
  }

  public async decideApproval(input: {
    approvalId: number;
    status: AgentApprovalStatus;
    approverId: number;
    comment: string;
  }): Promise<AgentApproval> {
    const a = this.approvals.get(input.approvalId);
    if (!a) {
      throw new Error('not found');
    }
    a.status = input.status;
    a.approverId = input.approverId;
    a.comment = input.comment;
    return a;
  }
}

describe('V2.0 Phase 3 — Model Gateway & Multi-Agent Runtime', () => {
  it('routes internal data to cloud LLM and blocks cloud fallback for sensitive data when private node fails', async () => {
    const registry = new LlmProviderRegistry();
    registry.register(new StubLlmProvider('private-vllm', 'private-qwen2.5-14b', true), false);
    registry.register(new StubLlmProvider('qwen', 'qwen-plus', false), true);

    const repo = new InMemoryModelGatewayRepo();
    const gateway = new ModelGatewayService(repo, registry);

    // 1. internal 数据正常路由至云端 qwen
    const res = await gateway.invoke({
      taskType: 'chat',
      tenantId: 1,
      userId: 100,
      dataClassification: 'internal',
      traceId: 'tr-internal-1',
      input: { messages: [{ role: 'user', content: '你好' }] },
    });
    expect(res.provider).toBe('qwen');
    expect(res.output.content).toContain('[qwen]');

    // 2. sensitive 数据在私有节点不可用时必须被数据治理策略阻断，严禁降级至云端
    await expect(
      gateway.invoke({
        taskType: 'chat',
        tenantId: 1,
        userId: 100,
        dataClassification: 'sensitive',
        traceId: 'tr-sensitive-1',
        input: { messages: [{ role: 'user', content: '敏感内部数据' }] },
      }),
    ).rejects.toThrow('禁止降级至云端模型');
  });

  it('executes parallel DAG workflow, blocks cyclic graphs, enforces tool permissions, and supports human approval', async () => {
    const repo = new InMemoryAgentRepo();
    const runtime = new AgentRuntimeService(repo);

    // 1. 环依赖 DAG 必须被拒绝（防止无限循环）
    expect(() =>
      buildDagTopologicalWaves([
        { nodeKey: 'a', nodeType: 'agent', dependsOn: ['b'] },
        { nodeKey: 'b', nodeType: 'agent', dependsOn: ['a'] },
      ]),
    ).toThrow('存在环依赖');

    // 2. 并行 DAG：knowledge_tool + evaluator 并行执行 -> reviewer 汇总审核
    const wf = await runtime.createWorkflow({
      name: 'scoring-and-review-dag',
      nodes: [
        { nodeKey: 'rag_tool', nodeType: 'tool', toolCode: 'knowledge_search' },
        { nodeKey: 'score_agent', nodeType: 'agent', agentCode: 'evaluator' },
        {
          nodeKey: 'safety_review',
          nodeType: 'agent',
          agentCode: 'reviewer',
          dependsOn: ['rag_tool', 'score_agent'],
        },
      ],
    });
    const runRes = await runtime.runWorkflowTask({
      tenantId: 1,
      userId: 100,
      userPermissions: ['practice:session:use'],
      workflowId: wf.id,
      input: { query: '课堂纪律沟通策略' },
      traceId: 'agent-tr-1',
    });
    expect(runRes.task.status).toBe('SUCCEEDED');
    expect(runRes.steps).toHaveLength(3);

    // 3. 工具越权调用必须被拦截并写入 DENIED 审计记录
    const adminWf = await runtime.createWorkflow({
      name: 'admin-export-dag',
      nodes: [{ nodeKey: 'export', nodeType: 'tool', toolCode: 'tenant_admin_export' }],
    });
    await expect(
      runtime.runWorkflowTask({
        tenantId: 1,
        userId: 100,
        userPermissions: ['practice:session:use'],
        workflowId: adminWf.id,
        input: {},
        traceId: 'agent-tr-denied',
      }),
    ).rejects.toThrow('权限不足');
    expect(repo.toolCalls.some((c) => c.status === 'DENIED')).toBe(true);

    // 4. 人工审批门禁：暂停 -> 审批通过
    const approvalWf = await runtime.createWorkflow({
      name: 'human-approval-dag',
      nodes: [
        { nodeKey: 'plan', nodeType: 'agent', agentCode: 'orchestrator' },
        {
          nodeKey: 'gate',
          nodeType: 'approval',
          dependsOn: ['plan'],
          approvalType: 'HUMAN_REVIEW',
        },
      ],
    });
    const paused = await runtime.runWorkflowTask({
      tenantId: 1,
      userId: 100,
      userPermissions: ['practice:session:use'],
      workflowId: approvalWf.id,
      input: { topic: '发布新评分规则' },
      traceId: 'agent-tr-approval',
    });
    expect(paused.task.status).toBe('WAITING_APPROVAL');
    expect(paused.pendingApproval?.status).toBe('PENDING');

    const decided = await runtime.decideApproval({
      tenantId: 1,
      approvalId: paused.pendingApproval!.id,
      approverId: 1,
      decision: 'APPROVED',
      comment: '核查通过',
    });
    expect(decided.taskStatus).toBe('SUCCEEDED');
  });
});
