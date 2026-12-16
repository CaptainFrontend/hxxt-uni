import { AppError, ErrorCode } from '../../common/errors.js';

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
  ) {}

  public check(key: string, now = Date.now()): void {
    const cutoff = now - this.windowMs;
    const timestamps = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (timestamps.length >= this.maxRequests) {
      this.hits.set(key, timestamps);
      throw new AppError('Too many requests, please try again later', ErrorCode.CONFLICT, 429);
    }

    timestamps.push(now);
    this.hits.set(key, timestamps);
  }
}
