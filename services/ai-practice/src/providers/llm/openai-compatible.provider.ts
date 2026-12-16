import { randomUUID } from 'node:crypto';
import { classifyHttpError, LlmProviderError } from './llm-errors.js';
import type {
  LlmCompletionRequest,
  LlmCompletionResult,
  LlmProvider,
  LlmStreamChunk,
  LlmTokenUsage,
} from './llm.interface.js';

export interface OpenAiCompatibleOptions {
  providerName: string;
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  defaultTimeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface ChatCompletionJson {
  choices?: Array<{
    message?: { content?: string };
    delta?: { content?: string };
    finish_reason?: string | null;
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

export class OpenAiCompatibleProvider implements LlmProvider {
  public readonly providerName: string;
  public readonly defaultModel: string;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly defaultTimeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OpenAiCompatibleOptions) {
    this.providerName = options.providerName;
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiKey = options.apiKey;
    this.defaultModel = options.defaultModel;
    this.defaultTimeoutMs = options.defaultTimeoutMs ?? 30_000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  public async complete(request: LlmCompletionRequest): Promise<LlmCompletionResult> {
    const traceId = request.traceId ?? randomUUID();
    const model = request.model ?? this.defaultModel;
    const start = Date.now();

    const response = await this.sendRequest(request, model, false, traceId);
    const json = (await response.json()) as ChatCompletionJson;
    const content = json.choices?.[0]?.message?.content;

    if (typeof content !== 'string') {
      throw new LlmProviderError({
        message: 'LLM response missing choices[0].message.content',
        provider: this.providerName,
        category: 'INVALID_RESPONSE',
        traceId,
      });
    }

    return {
      content,
      usage: normalizeUsage(json.usage),
      provider: this.providerName,
      model,
      traceId,
      latencyMs: Date.now() - start,
    };
  }

  public async *stream(request: LlmCompletionRequest): AsyncIterable<LlmStreamChunk> {
    const traceId = request.traceId ?? randomUUID();
    const model = request.model ?? this.defaultModel;
    const response = await this.sendRequest(request, model, true, traceId);

    if (!response.body) {
      throw new LlmProviderError({
        message: 'Streaming response body is empty',
        provider: this.providerName,
        category: 'INVALID_RESPONSE',
        traceId,
      });
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let latestUsage: LlmTokenUsage | undefined;
    let finishReason: string | undefined;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (payload === '' || payload === '[DONE]') continue;

          const parsed = JSON.parse(payload) as ChatCompletionJson;
          if (parsed.usage) {
            latestUsage = normalizeUsage(parsed.usage);
          }
          const choice = parsed.choices?.[0];
          if (choice?.finish_reason) {
            finishReason = choice.finish_reason;
          }
          const delta = choice?.delta?.content;
          if (typeof delta === 'string' && delta.length > 0) {
            yield { type: 'delta', delta };
          }
        }
      }

      yield {
        type: 'done',
        usage: latestUsage ?? { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
        finishReason,
      };
    } catch (error) {
      if (error instanceof LlmProviderError) {
        throw error;
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new LlmProviderError({
          message: 'LLM stream aborted or timed out',
          provider: this.providerName,
          category: request.signal?.aborted ? 'ABORTED' : 'TIMEOUT',
          traceId,
          cause: error,
        });
      }
      throw new LlmProviderError({
        message: `Failed to parse LLM stream: ${error instanceof Error ? error.message : String(error)}`,
        provider: this.providerName,
        category: 'INVALID_RESPONSE',
        traceId,
        cause: error,
      });
    } finally {
      reader.releaseLock();
    }
  }

  private async sendRequest(
    request: LlmCompletionRequest,
    model: string,
    stream: boolean,
    traceId: string,
  ): Promise<Response> {
    if (!this.apiKey) {
      throw new LlmProviderError({
        message: `Missing API key for provider: ${this.providerName}`,
        provider: this.providerName,
        category: 'AUTH',
        traceId,
      });
    }

    const timeoutMs = request.timeoutMs ?? this.defaultTimeoutMs;
    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);

    const onParentAbort = () => timeoutController.abort();
    if (request.signal) {
      if (request.signal.aborted) {
        clearTimeout(timer);
        throw new LlmProviderError({
          message: 'LLM request aborted by caller',
          provider: this.providerName,
          category: 'ABORTED',
          traceId,
        });
      }
      request.signal.addEventListener('abort', onParentAbort, { once: true });
    }

    try {
      const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          'X-Trace-Id': traceId,
        },
        body: JSON.stringify({
          model,
          messages: request.messages,
          temperature: request.temperature ?? 0.7,
          max_tokens: request.maxTokens,
          stream,
          ...(stream ? { stream_options: { include_usage: true } } : {}),
        }),
        signal: timeoutController.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw classifyHttpError(
          response.status,
          this.providerName,
          `Upstream HTTP ${response.status}: ${text.slice(0, 300)}`,
          traceId,
        );
      }

      return response;
    } catch (error) {
      if (error instanceof LlmProviderError) {
        throw error;
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new LlmProviderError({
          message: request.signal?.aborted
            ? 'LLM request aborted by caller'
            : `LLM request timed out after ${timeoutMs}ms`,
          provider: this.providerName,
          category: request.signal?.aborted ? 'ABORTED' : 'TIMEOUT',
          traceId,
          cause: error,
        });
      }
      throw new LlmProviderError({
        message: `LLM request failed: ${error instanceof Error ? error.message : String(error)}`,
        provider: this.providerName,
        category: 'UPSTREAM',
        traceId,
        cause: error,
      });
    } finally {
      clearTimeout(timer);
      request.signal?.removeEventListener('abort', onParentAbort);
    }
  }
}

function normalizeUsage(usage?: ChatCompletionJson['usage']): LlmTokenUsage {
  const inputTokens = usage?.prompt_tokens ?? 0;
  const outputTokens = usage?.completion_tokens ?? 0;
  const totalTokens = usage?.total_tokens ?? inputTokens + outputTokens;
  return { inputTokens, outputTokens, totalTokens };
}
