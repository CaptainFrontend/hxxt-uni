export type LlmErrorCategory =
  'AUTH' | 'RATE_LIMIT' | 'TIMEOUT' | 'UPSTREAM' | 'INVALID_RESPONSE' | 'ABORTED';

export class LlmProviderError extends Error {
  public readonly provider: string;
  public readonly category: LlmErrorCategory;
  public readonly statusCode?: number;
  public readonly traceId?: string;

  constructor(options: {
    message: string;
    provider: string;
    category: LlmErrorCategory;
    statusCode?: number;
    traceId?: string;
    cause?: unknown;
  }) {
    super(options.message, { cause: options.cause });
    this.name = 'LlmProviderError';
    this.provider = options.provider;
    this.category = options.category;
    this.statusCode = options.statusCode;
    this.traceId = options.traceId;
  }
}

export function classifyHttpError(
  statusCode: number,
  provider: string,
  message: string,
  traceId?: string,
): LlmProviderError {
  if (statusCode === 401 || statusCode === 403) {
    return new LlmProviderError({
      message,
      provider,
      category: 'AUTH',
      statusCode,
      traceId,
    });
  }
  if (statusCode === 429) {
    return new LlmProviderError({
      message,
      provider,
      category: 'RATE_LIMIT',
      statusCode,
      traceId,
    });
  }
  return new LlmProviderError({
    message,
    provider,
    category: 'UPSTREAM',
    statusCode,
    traceId,
  });
}
