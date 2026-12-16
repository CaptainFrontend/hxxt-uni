export type LlmRole = 'system' | 'user' | 'assistant';

export interface LlmMessage {
  role: LlmRole;
  content: string;
}

export interface LlmTokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface LlmCompletionRequest {
  messages: LlmMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  traceId?: string;
  signal?: AbortSignal;
}

export interface LlmStreamChunk {
  type: 'delta' | 'done';
  delta?: string;
  usage?: LlmTokenUsage;
  finishReason?: string;
}

export interface LlmCompletionResult {
  content: string;
  usage: LlmTokenUsage;
  provider: string;
  model: string;
  traceId: string;
  latencyMs: number;
}

export interface LlmProvider {
  readonly providerName: string;
  readonly defaultModel: string;
  complete(request: LlmCompletionRequest): Promise<LlmCompletionResult>;
  stream(request: LlmCompletionRequest): AsyncIterable<LlmStreamChunk>;
}
