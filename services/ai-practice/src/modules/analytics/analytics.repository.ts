import type { AuditEventInput, TenantAnalyticsOverview } from './analytics.types.js';

export interface AnalyticsRepository {
  getTenantOverview(tenantId: number): Promise<TenantAnalyticsOverview>;
  recordAuditEvent(input: AuditEventInput): Promise<number>;
}
