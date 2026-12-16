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

export interface AgentRuntimeRepository {
  listAgents(): Promise<AgentDefinition[]>;
  findAgentByCode(code: string): Promise<AgentDefinition | null>;
  upsertAgent(input: {
    code: string;
    name: string;
    status?: AgentStatus;
    configJson?: Record<string, unknown>;
  }): Promise<AgentDefinition>;

  createPromptVersion(input: {
    agentId: number;
    promptContent: string;
    status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  }): Promise<AgentPromptVersion>;

  findToolByCode(toolCode: string): Promise<AgentToolDefinition | null>;
  recordToolCall(input: {
    taskId: number;
    toolId: number;
    argumentsJson: Record<string, unknown>;
    resultJson: Record<string, unknown>;
    status: 'SUCCEEDED' | 'DENIED' | 'FAILED';
  }): Promise<void>;

  createWorkflow(input: {
    name: string;
    nodes: DagWorkflowNode[];
  }): Promise<AgentWorkflowDefinition>;
  findWorkflowById(workflowId: number): Promise<AgentWorkflowDefinition | null>;

  createTask(input: {
    tenantId: number;
    userId: number;
    workflowId: number;
    traceId: string;
    inputJson: Record<string, unknown>;
  }): Promise<AgentTask>;
  findTaskById(tenantId: number, taskId: number): Promise<AgentTask | null>;
  updateTask(
    taskId: number,
    status: AgentTaskStatus,
    outputJson?: Record<string, unknown> | null,
  ): Promise<void>;

  appendTaskStep(input: {
    taskId: number;
    agentId: number;
    nodeKey: string;
    stepNo: number;
    status: 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'WAITING_APPROVAL';
    inputJson: Record<string, unknown>;
    outputJson: Record<string, unknown>;
  }): Promise<AgentTaskStep>;
  listTaskSteps(taskId: number): Promise<AgentTaskStep[]>;

  createApproval(input: {
    taskId: number;
    nodeKey: string;
    approvalType: string;
  }): Promise<AgentApproval>;
  findApprovalById(approvalId: number): Promise<AgentApproval | null>;
  decideApproval(input: {
    approvalId: number;
    status: AgentApprovalStatus;
    approverId: number;
    comment: string;
  }): Promise<AgentApproval>;
}
