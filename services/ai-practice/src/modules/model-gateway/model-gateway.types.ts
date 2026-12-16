import type { LlmMessage } from '../../providers/llm/llm.interface.js';

export type ModelTaskType = 'chat' | 'score' | 'summary' | 'asr' | 'tts';
export type DataClassification = 'public' | 'internal' | 'sensitive';
export type ModelProviderType = 'private' | 'cloud';
export type ModelFallbackPolicy = 'PRIVATE_ONLY' | 'ALLOW_CLOUD' | 'NONE';

export interface ModelProviderRecord {
  id: number;
  code: string;
  providerType: ModelProviderType;
  endpointRef: string;
  status: number;
}

export interface RegisteredModel {
  id: number;
  modelCode: string;
  modelType: string;
  providerId: number;
  providerCode: string;
  providerType: ModelProviderType;
  capabilities: string[];
  status: number;
}

export interface ModelRouteRule {
  id: number;
  taskType: ModelTaskType;
  dataLevel: DataClassification;
  modelId: number;
  modelCode: string;
  providerCode: string;
  providerType: ModelProviderType;
  priority: number;
  fallbackPolicy: ModelFallbackPolicy;
  enabled: boolean;
}

export interface ModelRequest<
  TInput = { messages: LlmMessage[]; temperature?: number; maxTokens?: number },
> {
  taskType: ModelTaskType;
  tenantId: number;
  userId: number;
  dataClassification: DataClassification;
  modelProfile?: string;
  input: TInput;
  traceId: string;
  timeoutMs?: number;
}

export interface ModelResponse<TOutput = { content: string }> {
  requestId: number;
  provider: string;
  providerType: ModelProviderType;
  model: string;
  modelVersion?: string;
  output: TOutput;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    audioSeconds?: number;
  };
  latencyMs: number;
  fallbackUsed: boolean;
}

export interface ModelUsageSummary {
  totalRequests: number;
  succeededRequests: number;
  blockedRequests: number;
  totalInputUnits: number;
  totalOutputUnits: number;
  totalCostAmount: number;
}
