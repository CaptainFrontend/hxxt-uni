import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { AnalyticsRepository } from './analytics.repository.js';
import type { AuditEventInput, TenantAnalyticsOverview } from './analytics.types.js';

interface CountRow extends RowDataPacket {
  cnt: number;
  total_amount?: string | number | null;
}

export class MysqlAnalyticsRepository implements AnalyticsRepository {
  public constructor(private readonly pool: Pool) {}

  public async getTenantOverview(tenantId: number): Promise<TenantAnalyticsOverview> {
    const [courseRows] = await this.pool.query<CountRow[]>(
      `SELECT COUNT(*) AS cnt FROM lms_courses WHERE tenant_id = ? AND deleted_at IS NULL`,
      [tenantId],
    );
    const [certRows] = await this.pool.query<CountRow[]>(
      `SELECT COUNT(*) AS cnt FROM lms_certificates WHERE tenant_id = ?`,
      [tenantId],
    );
    const [orderRows] = await this.pool.query<CountRow[]>(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(total_amount), 0) AS total_amount
       FROM commerce_orders WHERE tenant_id = ? AND status = 'PAID'`,
      [tenantId],
    );
    const [modelRows] = await this.pool.query<CountRow[]>(
      `SELECT COUNT(*) AS cnt FROM model_requests WHERE tenant_id = ?`,
      [tenantId],
    );
    const [blockedRows] = await this.pool.query<CountRow[]>(
      `SELECT COUNT(*) AS cnt FROM model_requests WHERE tenant_id = ? AND status = 'BLOCKED'`,
      [tenantId],
    );
    const [agentRows] = await this.pool.query<CountRow[]>(
      `SELECT COUNT(*) AS cnt FROM agent_tasks WHERE tenant_id = ?`,
      [tenantId],
    );
    const [roomRows] = await this.pool.query<CountRow[]>(
      `SELECT COUNT(*) AS cnt FROM media_rooms WHERE tenant_id = ?`,
      [tenantId],
    );
    const [avatarRows] = await this.pool.query<CountRow[]>(
      `SELECT COUNT(*) AS cnt FROM avatar_tasks WHERE tenant_id = ?`,
      [tenantId],
    );

    return {
      tenantId,
      lmsCourses: Number(courseRows[0]?.cnt ?? 0),
      lmsCertificates: Number(certRows[0]?.cnt ?? 0),
      commercePaidOrders: Number(orderRows[0]?.cnt ?? 0),
      commercePaidAmountCents: Number(orderRows[0]?.total_amount ?? 0),
      modelRequests: Number(modelRows[0]?.cnt ?? 0),
      modelBlockedRequests: Number(blockedRows[0]?.cnt ?? 0),
      agentTasks: Number(agentRows[0]?.cnt ?? 0),
      mediaRooms: Number(roomRows[0]?.cnt ?? 0),
      avatarTasks: Number(avatarRows[0]?.cnt ?? 0),
      generatedAt: new Date().toISOString(),
    };
  }

  public async recordAuditEvent(input: AuditEventInput): Promise<number> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO audit_events (tenant_id, user_id, event_type, resource_type, resource_id, payload_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.userId,
        input.eventType,
        input.resourceType,
        input.resourceId,
        input.payload ? JSON.stringify(input.payload) : null,
      ],
    );
    return Number(res.insertId);
  }
}
