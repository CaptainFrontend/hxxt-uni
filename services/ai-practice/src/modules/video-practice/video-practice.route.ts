import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import { verifyInternalServiceSecret } from '../../infrastructure/auth/internal-auth.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { VideoPracticeOrchestrator } from './video-practice.orchestrator.js';

const createVideoSessionSchema = z.object({
  scene_code: z.string().min(1).default('SC-REPORT-001'),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  training_type: z.string().max(64).optional(),
  avatar_id: z.string().max(64).optional(),
  voice_id: z.string().max(64).optional(),
});

const turnSchema = z.object({
  text: z.string().min(1).max(4000),
  voice_id: z.string().max(64).optional(),
});

const interruptSchema = z.object({
  reason: z.string().max(120).optional(),
});

export function registerVideoPracticeRoutes(
  app: FastifyInstance,
  orchestrator: VideoPracticeOrchestrator,
  iamService: IamService,
  internalSecret?: string,
): void {
  app.post('/api/v2/video-practice/sessions', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = createVideoSessionSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new AppError(
        `创建视频对练参数无效: ${parsed.error.message}`,
        ErrorCode.BAD_REQUEST,
        400,
      );
    }
    const res = await orchestrator.createSession({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      displayName: ctx.username,
      sceneCode: parsed.data.scene_code,
      difficulty: parsed.data.difficulty,
      trainingType: parsed.data.training_type,
      avatarId: parsed.data.avatar_id,
      voiceId: parsed.data.voice_id,
    });
    return reply.send({ code: 0, message: 'success', data: res });
  });

  app.post<{ Params: { sessionId: string } }>(
    '/api/v2/video-practice/sessions/:sessionId/turn',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const parsed = turnSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`发言参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const res = await orchestrator.handleTurn({
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        sessionId: request.params.sessionId,
        learnerText: parsed.data.text,
        voiceId: parsed.data.voice_id,
      });
      return reply.send({ code: 0, message: 'success', data: res });
    },
  );

  app.post<{ Params: { sessionId: string } }>(
    '/api/v2/video-practice/sessions/:sessionId/interrupt',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const parsed = interruptSchema.safeParse(request.body ?? {});
      const res = await orchestrator.interrupt({
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        sessionId: request.params.sessionId,
        reason: parsed.success ? parsed.data.reason : undefined,
      });
      return reply.send({ code: 0, message: 'success', data: res });
    },
  );

  app.get<{ Params: { sessionId: string } }>(
    '/api/v2/video-practice/sessions/:sessionId/status',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const status = await orchestrator.getStatus(
        ctx.tenantId,
        ctx.userId,
        request.params.sessionId,
      );
      return reply.send({ code: 0, message: 'success', data: status });
    },
  );

  app.post<{ Params: { sessionId: string } }>(
    '/api/v2/video-practice/sessions/:sessionId/finish',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const res = await orchestrator.finishSession({
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        sessionId: request.params.sessionId,
      });
      return reply.send({ code: 0, message: 'success', data: res });
    },
  );

  if (internalSecret) {
    app.post('/internal/practice/video/sessions', async (request, reply) => {
      verifyInternalServiceSecret(request, internalSecret);
      const body = (request.body ?? {}) as Record<string, unknown>;
      const userId = Number(body.user_id ?? 0);
      if (!Number.isInteger(userId) || userId <= 0) {
        throw new AppError('缺少有效的 user_id', ErrorCode.BAD_REQUEST, 400);
      }
      const parsed = createVideoSessionSchema.safeParse(body);
      if (!parsed.success) {
        throw new AppError(
          `创建视频对练参数无效: ${parsed.error.message}`,
          ErrorCode.BAD_REQUEST,
          400,
        );
      }
      const res = await orchestrator.createSession({
        tenantId: Number(body.tenant_id ?? 1),
        userId,
        displayName: String(body.display_name ?? `user_${userId}`),
        sceneCode: parsed.data.scene_code,
        difficulty: parsed.data.difficulty,
        trainingType: parsed.data.training_type,
        avatarId: parsed.data.avatar_id,
        voiceId: parsed.data.voice_id,
      });
      return reply.send({ code: 0, message: 'success', data: res });
    });

    app.post<{ Params: { sessionId: string } }>(
      '/internal/practice/video/sessions/:sessionId/turn',
      async (request, reply) => {
        verifyInternalServiceSecret(request, internalSecret);
        const body = (request.body ?? {}) as Record<string, unknown>;
        const userId = Number(body.user_id ?? 0);
        const parsed = turnSchema.safeParse(body);
        if (!Number.isInteger(userId) || userId <= 0 || !parsed.success) {
          throw new AppError('内部视频发言参数无效', ErrorCode.BAD_REQUEST, 400);
        }
        const res = await orchestrator.handleTurn({
          tenantId: Number(body.tenant_id ?? 1),
          userId,
          sessionId: request.params.sessionId,
          learnerText: parsed.data.text,
          voiceId: parsed.data.voice_id,
        });
        return reply.send({ code: 0, message: 'success', data: res });
      },
    );

    app.post<{ Params: { sessionId: string } }>(
      '/internal/practice/video/sessions/:sessionId/interrupt',
      async (request, reply) => {
        verifyInternalServiceSecret(request, internalSecret);
        const body = (request.body ?? {}) as Record<string, unknown>;
        const userId = Number(body.user_id ?? 0);
        if (!Number.isInteger(userId) || userId <= 0) {
          throw new AppError('缺少有效的 user_id', ErrorCode.BAD_REQUEST, 400);
        }
        const res = await orchestrator.interrupt({
          tenantId: Number(body.tenant_id ?? 1),
          userId,
          sessionId: request.params.sessionId,
          reason: typeof body.reason === 'string' ? body.reason : undefined,
        });
        return reply.send({ code: 0, message: 'success', data: res });
      },
    );

    app.post<{ Params: { sessionId: string } }>(
      '/internal/practice/video/sessions/:sessionId/finish',
      async (request, reply) => {
        verifyInternalServiceSecret(request, internalSecret);
        const body = (request.body ?? {}) as Record<string, unknown>;
        const userId = Number(body.user_id ?? 0);
        if (!Number.isInteger(userId) || userId <= 0) {
          throw new AppError('缺少有效的 user_id', ErrorCode.BAD_REQUEST, 400);
        }
        const res = await orchestrator.finishSession({
          tenantId: Number(body.tenant_id ?? 1),
          userId,
          sessionId: request.params.sessionId,
        });
        return reply.send({ code: 0, message: 'success', data: res });
      },
    );
  }
}
