export type AgentStatus = 'ACTIVE' | 'DISABLED';
export type WorkflowNodeType = 'agent' | 'tool' | 'approval' | 'condition';
export type AgentTaskStatus = 'RUNNING' | 'WAITING_APPROVAL' | 'SUCCEEDED' | 'FAILED' | 'REJECTED';
export type AgentApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AgentDefinition {
  id: number;
  code: string;
  name: string;
  version: number;
  status: AgentStatus;
  configJson: Record<string, unknown> | null;
}

export interface AgentPromptVersion {
  id: number;
  agentId: number;
  version: number;
  promptContent: string;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
}

export interface AgentToolDefinition {
  id: number;
  toolCode: string;
  name: string;
  inputSchema: Record<string, unknown> | null;
  permissionScope: string;
  status: number;
}

export interface DagWorkflowNode {
  nodeKey: string;
  nodeType: WorkflowNodeType;
  dependsOn?: string[];
  agentCode?: string;
  toolCode?: string;
  approvalType?: string;
  config?: Record<string, unknown>;
}

export interface AgentWorkflowDefinition {
  id: number;
  name: string;
  version: number;
  nodes: DagWorkflowNode[];
  status: string;
}

export interface AgentTask {
  id: number;
  tenantId: number;
  userId: number;
  workflowId: number;
  status: AgentTaskStatus;
  traceId: string;
  inputJson: Record<string, unknown> | null;
  outputJson: Record<string, unknown> | null;
  createdAt: string;
}

export interface AgentTaskStep {
  id: number;
  taskId: number;
  agentId: number;
  nodeKey: string;
  stepNo: number;
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'WAITING_APPROVAL';
  inputJson: Record<string, unknown> | null;
  outputJson: Record<string, unknown> | null;
}

export interface AgentApproval {
  id: number;
  taskId: number;
  nodeKey: string;
  approvalType: string;
  status: AgentApprovalStatus;
  approverId: number;
  comment: string;
}

export interface RunAgentTaskInput {
  tenantId: number;
  userId: number;
  userPermissions: string[];
  workflowId: number;
  input: Record<string, unknown>;
  traceId: string;
  maxSteps?: number;
}

export interface RunAgentTaskResult {
  task: AgentTask;
  steps: AgentTaskStep[];
  pendingApproval: AgentApproval | null;
}
