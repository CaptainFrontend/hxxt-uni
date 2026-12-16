import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { SceneEngineService } from './scene.service.js';

const nextPromptSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  training_type: z.string().max(64).optional(),
  history: z
    .array(
      z.object({
        message_id: z.string().min(1),
        speaker: z.enum(['user', 'assistant']),
        content: z.string(),
      }),
    )
    .default([]),
});

const evaluateSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  transcript: z
    .array(
      z.object({
        message_id: z.string().min(1),
        speaker: z.enum(['user', 'assistant']),
        content: z.string(),
      }),
    )
    .min(1),
});

const reviewSchema = z.object({
  session_no: z.string().min(1).max(64),
  adjusted_score: z.number().min(0).max(100).nullable().optional(),
  review_comment: z.string().min(1).max(2000),
  rescore_requested: z.boolean().optional(),
});

export function registerSceneRoutes(
  app: FastifyInstance,
  sceneService: SceneEngineService,
  iamService: IamService,
): void {
  app.get('/api/v2/scenes', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const list = await sceneService.listScenes(ctx.tenantId);
    return reply.send({ code: 0, message: 'success', data: { list } });
  });

  app.get<{ Params: { sceneCode: string } }>(
    '/api/v2/scenes/:sceneCode',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const scene = await sceneService.getSceneByCode(ctx.tenantId, request.params.sceneCode);
      return reply.send({ code: 0, message: 'success', data: scene });
    },
  );

  app.post<{ Params: { sceneCode: string } }>(
    '/api/v2/scenes/:sceneCode/next-prompt',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const parsed = nextPromptSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        throw new AppError(`动态追问参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const plan = await sceneService.buildDynamicTurnPlan({
        tenantId: ctx.tenantId,
        sceneCode: request.params.sceneCode,
        difficulty: parsed.data.difficulty,
        trainingType: parsed.data.training_type,
        history: parsed.data.history.map((m) => ({
          messageId: m.message_id,
          speaker: m.speaker,
          content: m.content,
        })),
      });
      return reply.send({ code: 0, message: 'success', data: plan });
    },
  );

  app.post<{ Params: { sceneCode: string } }>(
    '/api/v2/scenes/:sceneCode/evaluate',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const parsed = evaluateSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`场景评分参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const report = await sceneService.evaluateTranscript({
        tenantId: ctx.tenantId,
        sceneCode: request.params.sceneCode,
        difficulty: parsed.data.difficulty,
        transcript: parsed.data.transcript.map((m) => ({
          messageId: m.message_id,
          speaker: m.speaker,
          content: m.content,
        })),
      });
      return reply.send({ code: 0, message: 'success', data: report });
    },
  );

  app.post<{ Params: { sceneCode: string } }>(
    '/api/v2/scenes/:sceneCode/reviews',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const parsed = reviewSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`人工复核参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const review = await sceneService.submitHumanReview({
        tenantId: ctx.tenantId,
        sessionNo: parsed.data.session_no,
        sceneCode: request.params.sceneCode,
        reviewerId: ctx.userId,
        adjustedScore: parsed.data.adjusted_score,
        reviewComment: parsed.data.review_comment,
        rescoreRequested: parsed.data.rescore_requested,
      });
      return reply.send({ code: 0, message: 'success', data: review });
    },
  );
}
