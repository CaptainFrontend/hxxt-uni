import type { AnalyticsRepository } from './analytics.repository.js';
import type { AuditEventInput, TenantAnalyticsOverview } from './analytics.types.js';

export class AnalyticsService {
  private readonly startedAtMs = Date.now();

  public constructor(private readonly repo: AnalyticsRepository) {}

  public async getTenantOverview(tenantId: number): Promise<TenantAnalyticsOverview> {
    return this.repo.getTenantOverview(tenantId);
  }

  public async recordAuditEvent(input: AuditEventInput): Promise<{ id: number }> {
    const id = await this.repo.recordAuditEvent(input);
    return { id };
  }

  public formatPrometheusMetrics(): string {
    const uptimeSeconds = Math.floor((Date.now() - this.startedAtMs) / 1000);
    const mem = process.memoryUsage();
    return [
      '# HELP hxxt_ai_practice_uptime_seconds Process uptime in seconds',
      '# TYPE hxxt_ai_practice_uptime_seconds gauge',
      `hxxt_ai_practice_uptime_seconds ${uptimeSeconds}`,
      '# HELP hxxt_ai_practice_memory_rss_bytes Resident set size in bytes',
      '# TYPE hxxt_ai_practice_memory_rss_bytes gauge',
      `hxxt_ai_practice_memory_rss_bytes ${mem.rss}`,
      '# HELP hxxt_ai_practice_memory_heap_used_bytes V8 heap used in bytes',
      '# TYPE hxxt_ai_practice_memory_heap_used_bytes gauge',
      `hxxt_ai_practice_memory_heap_used_bytes ${mem.heapUsed}`,
      '',
    ].join('\n');
  }
}
