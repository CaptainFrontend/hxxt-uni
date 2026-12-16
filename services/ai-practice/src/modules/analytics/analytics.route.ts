import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { AnalyticsService } from './analytics.service.js';

const auditEventSchema = z.object({
  event_type: z.string().min(1).max(64),
  resource_type: z.string().max(64).default(''),
  resource_id: z.string().max(100).default(''),
  payload: z.record(z.unknown()).optional(),
});

export function registerAnalyticsRoutes(
  app: FastifyInstance,
  analyticsService: AnalyticsService,
  iamService: IamService,
): void {
  app.get('/metrics', async (_request, reply) => {
    return reply
      .header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
      .send(analyticsService.formatPrometheusMetrics());
  });

  app.get('/api/v2/analytics/overview', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const overview = await analyticsService.getTenantOverview(ctx.tenantId);
    return reply.send({ code: 0, message: 'success', data: overview });
  });

  app.post('/api/v2/analytics/audit-events', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = auditEventSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`审计事件参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const res = await analyticsService.recordAuditEvent({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      eventType: parsed.data.event_type,
      resourceType: parsed.data.resource_type,
      resourceId: parsed.data.resource_id,
      payload: parsed.data.payload,
    });
    return reply.send({ code: 0, message: 'success', data: res });
  });
}
