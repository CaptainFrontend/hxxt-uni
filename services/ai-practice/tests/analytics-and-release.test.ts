import { describe, expect, it } from 'vitest';
import { AnalyticsService } from '../src/modules/analytics/analytics.service.js';

describe('V2.0 Phase 6 — Analytics & Prometheus Telemetry', () => {
  it('aggregates tenant overview and formats Prometheus metrics', async () => {
    const service = new AnalyticsService({
      async getTenantOverview(tenantId: number) {
        return {
          tenantId,
          lmsCourses: 5,
          lmsCertificates: 3,
          commercePaidOrders: 4,
          commercePaidAmountCents: 79600,
          modelRequests: 12,
          modelBlockedRequests: 1,
          agentTasks: 6,
          mediaRooms: 2,
          avatarTasks: 1,
          generatedAt: new Date().toISOString(),
        };
      },
      async recordAuditEvent() {
        return 42;
      },
    });

    const overview = await service.getTenantOverview(1);
    expect(overview.commercePaidAmountCents).toBe(79600);
    expect(overview.lmsCourses).toBe(5);

    const audit = await service.recordAuditEvent({
      tenantId: 1,
      userId: 1,
      eventType: 'RELEASE_CHECK',
      resourceType: 'system',
      resourceId: 'v2.0',
    });
    expect(audit.id).toBe(42);

    const metrics = service.formatPrometheusMetrics();
    expect(metrics).toContain('hxxt_ai_practice_uptime_seconds');
    expect(metrics).toContain('hxxt_ai_practice_memory_rss_bytes');
  });
});
