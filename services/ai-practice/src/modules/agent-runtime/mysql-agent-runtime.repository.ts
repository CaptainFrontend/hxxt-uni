import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { AgentRuntimeRepository } from './agent-runtime.repository.js';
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
} from './agent-runtime.types.js';

interface AgentRow extends RowDataPacket {
  id: number;
  code: string;
  name: string;
  version: number;
  status: AgentStatus;
  config_json: string | Record<string, unknown> | null;
}

interface ToolRow extends RowDataPacket {
  id: number;
  tool_code: string;
  name: string;
  input_schema: string | Record<string, unknown> | null;
  permission_scope: string;
  status: number;
}

interface WorkflowRow extends RowDataPacket {
  id: number;
  name: string;
  version: number;
  definition_json: string | { nodes?: DagWorkflowNode[] };
  status: string;
}

interface TaskRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  user_id: number;
  workflow_id: number;
  status: AgentTaskStatus;
  trace_id: string;
  input_json: string | Record<string, unknown> | null;
  output_json: string | Record<string, unknown> | null;
  created_at: Date | string;
}

interface StepRow extends RowDataPacket {
  id: number;
  task_id: number;
  agent_id: number;
  node_key: string;
  step_no: number;
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'WAITING_APPROVAL';
  input_json: string | Record<string, unknown> | null;
  output_json: string | Record<string, unknown> | null;
}

interface ApprovalRow extends RowDataPacket {
  id: number;
  task_id: number;
  node_key: string;
  approval_type: string;
  status: AgentApprovalStatus;
  approver_id: number;
  comment: string;
}

interface MaxVerRow extends RowDataPacket {
  max_ver: number | null;
}

function parseJsonObject(val: unknown): Record<string, unknown> | null {
  if (val === null || val === undefined) {
    return null;
  }
  if (typeof val === 'string') {
    try {
      const parsed: unknown = JSON.parse(val);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return typeof val === 'object' ? (val as Record<string, unknown>) : null;
}

export class MysqlAgentRuntimeRepository implements AgentRuntimeRepository {
  public constructor(private readonly pool: Pool) {}

  public async listAgents(): Promise<AgentDefinition[]> {
    const [rows] = await this.pool.query<AgentRow[]>(
      `SELECT id, code, name, version, status, config_json FROM agent_definitions ORDER BY id ASC`,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      code: r.code,
      name: r.name,
      version: Number(r.version),
      status: r.status,
      configJson: parseJsonObject(r.config_json),
    }));
  }

  public async findAgentByCode(code: string): Promise<AgentDefinition | null> {
    const [rows] = await this.pool.query<AgentRow[]>(
      `SELECT id, code, name, version, status, config_json FROM agent_definitions WHERE code = ? LIMIT 1`,
      [code],
    );
    const r = rows[0];
    if (!r) {
      return null;
    }
    return {
      id: Number(r.id),
      code: r.code,
      name: r.name,
      version: Number(r.version),
      status: r.status,
      configJson: parseJsonObject(r.config_json),
    };
  }

  public async upsertAgent(input: {
    code: string;
    name: string;
    status?: AgentStatus;
    configJson?: Record<string, unknown>;
  }): Promise<AgentDefinition> {
    const status: AgentStatus = input.status ?? 'ACTIVE';
    await this.pool.query(
      `INSERT INTO agent_definitions (code, name, version, status, config_json)
       VALUES (?, ?, 1, ?, ?)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         version = version + 1,
         status = VALUES(status),
         config_json = VALUES(config_json)`,
      [input.code, input.name, status, JSON.stringify(input.configJson ?? {})],
    );
    const found = await this.findAgentByCode(input.code);
    if (!found) {
      throw new Error('Failed to load upserted agent');
    }
    return found;
  }

  public async createPromptVersion(input: {
    agentId: number;
    promptContent: string;
    status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  }): Promise<AgentPromptVersion> {
    const [maxRows] = await this.pool.query<MaxVerRow[]>(
      `SELECT MAX(version) AS max_ver FROM agent_prompt_versions WHERE agent_id = ?`,
      [input.agentId],
    );
    const nextVersion = Number(maxRows[0]?.max_ver ?? 0) + 1;
    const status = input.status ?? 'ACTIVE';
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO agent_prompt_versions (agent_id, version, prompt_content, status)
       VALUES (?, ?, ?, ?)`,
      [input.agentId, nextVersion, input.promptContent, status],
    );
    return {
      id: Number(res.insertId),
      agentId: input.agentId,
      version: nextVersion,
      promptContent: input.promptContent,
      status,
    };
  }

  public async findToolByCode(toolCode: string): Promise<AgentToolDefinition | null> {
    const [rows] = await this.pool.query<ToolRow[]>(
      `SELECT id, tool_code, name, input_schema, permission_scope, status
       FROM agent_tool_definitions
       WHERE tool_code = ? AND status = 1
       LIMIT 1`,
      [toolCode],
    );
    const r = rows[0];
    if (!r) {
      return null;
    }
    return {
      id: Number(r.id),
      toolCode: r.tool_code,
      name: r.name,
      inputSchema: parseJsonObject(r.input_schema),
      permissionScope: r.permission_scope,
      status: Number(r.status),
    };
  }

  public async recordToolCall(input: {
    taskId: number;
    toolId: number;
    argumentsJson: Record<string, unknown>;
    resultJson: Record<string, unknown>;
    status: 'SUCCEEDED' | 'DENIED' | 'FAILED';
  }): Promise<void> {
    await this.pool.query(
      `INSERT INTO agent_tool_calls (task_id, tool_id, arguments, result, status)
       VALUES (?, ?, ?, ?, ?)`,
      [
        input.taskId,
        input.toolId,
        JSON.stringify(input.argumentsJson),
        JSON.stringify(input.resultJson),
        input.status,
      ],
    );
  }

  public async createWorkflow(input: {
    name: string;
    nodes: DagWorkflowNode[];
  }): Promise<AgentWorkflowDefinition> {
    const [maxRows] = await this.pool.query<MaxVerRow[]>(
      `SELECT MAX(version) AS max_ver FROM agent_workflows WHERE name = ?`,
      [input.name],
    );
    const version = Number(maxRows[0]?.max_ver ?? 0) + 1;
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO agent_workflows (name, version, definition_json, status)
       VALUES (?, ?, ?, 'ACTIVE')`,
      [input.name, version, JSON.stringify({ nodes: input.nodes })],
    );
    const workflowId = Number(res.insertId);
    for (const node of input.nodes) {
      await this.pool.query(
        `INSERT INTO agent_workflow_nodes (workflow_id, node_key, node_type, config_json)
         VALUES (?, ?, ?, ?)`,
        [workflowId, node.nodeKey, node.nodeType, JSON.stringify(node)],
      );
    }
    return {
      id: workflowId,
      name: input.name,
      version,
      nodes: input.nodes,
      status: 'ACTIVE',
    };
  }

  public async findWorkflowById(workflowId: number): Promise<AgentWorkflowDefinition | null> {
    const [rows] = await this.pool.query<WorkflowRow[]>(
      `SELECT id, name, version, definition_json, status FROM agent_workflows WHERE id = ? LIMIT 1`,
      [workflowId],
    );
    const r = rows[0];
    if (!r) {
      return null;
    }
    const parsed = parseJsonObject(r.definition_json);
    const nodes = Array.isArray(parsed?.nodes) ? (parsed.nodes as DagWorkflowNode[]) : [];
    return {
      id: Number(r.id),
      name: r.name,
      version: Number(r.version),
      nodes,
      status: r.status,
    };
  }

  public async createTask(input: {
    tenantId: number;
    userId: number;
    workflowId: number;
    traceId: string;
    inputJson: Record<string, unknown>;
  }): Promise<AgentTask> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO agent_tasks (tenant_id, user_id, workflow_id, status, trace_id, input_json)
       VALUES (?, ?, ?, 'RUNNING', ?, ?)`,
      [
        input.tenantId,
        input.userId,
        input.workflowId,
        input.traceId,
        JSON.stringify(input.inputJson),
      ],
    );
    return {
      id: Number(res.insertId),
      tenantId: input.tenantId,
      userId: input.userId,
      workflowId: input.workflowId,
      status: 'RUNNING',
      traceId: input.traceId,
      inputJson: input.inputJson,
      outputJson: null,
      createdAt: new Date().toISOString(),
    };
  }

  public async findTaskById(tenantId: number, taskId: number): Promise<AgentTask | null> {
    const [rows] = await this.pool.query<TaskRow[]>(
      `SELECT id, tenant_id, user_id, workflow_id, status, trace_id, input_json, output_json, created_at
       FROM agent_tasks
       WHERE id = ? AND tenant_id = ?
       LIMIT 1`,
      [taskId, tenantId],
    );
    const r = rows[0];
    if (!r) {
      return null;
    }
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      userId: Number(r.user_id),
      workflowId: Number(r.workflow_id),
      status: r.status,
      traceId: r.trace_id,
      inputJson: parseJsonObject(r.input_json),
      outputJson: parseJsonObject(r.output_json),
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    };
  }

  public async updateTask(
    taskId: number,
    status: AgentTaskStatus,
    outputJson?: Record<string, unknown> | null,
  ): Promise<void> {
    await this.pool.query(`UPDATE agent_tasks SET status = ?, output_json = ? WHERE id = ?`, [
      status,
      outputJson ? JSON.stringify(outputJson) : null,
      taskId,
    ]);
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
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO agent_task_steps (task_id, agent_id, node_key, step_no, status, input_json, output_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.taskId,
        input.agentId,
        input.nodeKey,
        input.stepNo,
        input.status,
        JSON.stringify(input.inputJson),
        JSON.stringify(input.outputJson),
      ],
    );
    return {
      id: Number(res.insertId),
      taskId: input.taskId,
      agentId: input.agentId,
      nodeKey: input.nodeKey,
      stepNo: input.stepNo,
      status: input.status,
      inputJson: input.inputJson,
      outputJson: input.outputJson,
    };
  }

  public async listTaskSteps(taskId: number): Promise<AgentTaskStep[]> {
    const [rows] = await this.pool.query<StepRow[]>(
      `SELECT id, task_id, agent_id, node_key, step_no, status, input_json, output_json
       FROM agent_task_steps
       WHERE task_id = ?
       ORDER BY step_no ASC, id ASC`,
      [taskId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      taskId: Number(r.task_id),
      agentId: Number(r.agent_id),
      nodeKey: r.node_key,
      stepNo: Number(r.step_no),
      status: r.status,
      inputJson: parseJsonObject(r.input_json),
      outputJson: parseJsonObject(r.output_json),
    }));
  }

  public async createApproval(input: {
    taskId: number;
    nodeKey: string;
    approvalType: string;
  }): Promise<AgentApproval> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO agent_approvals (task_id, node_key, approval_type, status)
       VALUES (?, ?, ?, 'PENDING')`,
      [input.taskId, input.nodeKey, input.approvalType],
    );
    return {
      id: Number(res.insertId),
      taskId: input.taskId,
      nodeKey: input.nodeKey,
      approvalType: input.approvalType,
      status: 'PENDING',
      approverId: 0,
      comment: '',
    };
  }

  public async findApprovalById(approvalId: number): Promise<AgentApproval | null> {
    const [rows] = await this.pool.query<ApprovalRow[]>(
      `SELECT id, task_id, node_key, approval_type, status, approver_id, comment
       FROM agent_approvals
       WHERE id = ?
       LIMIT 1`,
      [approvalId],
    );
    const r = rows[0];
    if (!r) {
      return null;
    }
    return {
      id: Number(r.id),
      taskId: Number(r.task_id),
      nodeKey: r.node_key,
      approvalType: r.approval_type,
      status: r.status,
      approverId: Number(r.approver_id),
      comment: r.comment,
    };
  }

  public async decideApproval(input: {
    approvalId: number;
    status: AgentApprovalStatus;
    approverId: number;
    comment: string;
  }): Promise<AgentApproval> {
    await this.pool.query(
      `UPDATE agent_approvals SET status = ?, approver_id = ?, comment = ? WHERE id = ?`,
      [input.status, input.approverId, input.comment, input.approvalId],
    );
    const updated = await this.findApprovalById(input.approvalId);
    if (!updated) {
      throw new Error('Failed to load decided approval');
    }
    return updated;
  }
}
