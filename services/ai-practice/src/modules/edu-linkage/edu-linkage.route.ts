import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { EduLinkageService } from './edu-linkage.service.js';

export function registerEduLinkageRoutes(
  app: FastifyInstance,
  linkageService: EduLinkageService,
  iamService: IamService,
): void {
  // TASK-312: AI Role Profiles
  app.get<{ Querystring: { scene_code?: string } }>(
    '/api/v2/edu/ai-roles',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const list = await linkageService.listAiRoles(ctx.tenantId, request.query.scene_code);
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  app.put<{ Params: { roleCode: string } }>(
    '/api/v2/edu/ai-roles/:roleCode',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const body = z
        .object({
          name: z.string().min(1).max(120),
          scene_code: z.string().max(64).optional(),
          avatar_id: z.string().max(64).optional(),
          voice_id: z.string().max(64).optional(),
          difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
          follow_up_strategy: z.record(z.unknown()).optional(),
          persona_prompt: z.string().max(2000).optional(),
          status: z.enum(['ACTIVE', 'DISABLED']).optional(),
        })
        .safeParse(request.body);
      if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
      const data = await linkageService.upsertAiRole({
        tenantId: ctx.tenantId,
        roleCode: request.params.roleCode,
        name: body.data.name,
        sceneCode: body.data.scene_code,
        avatarId: body.data.avatar_id,
        voiceId: body.data.voice_id,
        difficulty: body.data.difficulty,
        followUpStrategy: body.data.follow_up_strategy,
        personaPrompt: body.data.persona_prompt,
        status: body.data.status,
      });
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  // TASK-311 & TASK-313: Launch & Complete Linked Practice + Delete Media
  app.post<{ Params: { activityId: string } }>(
    '/api/v2/edu/linkage/activities/:activityId/launch-practice',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const body = z
        .object({
          course_id: z.coerce.number().int().positive(),
          mode: z.enum(['text', 'voice', 'video']).default('video'),
          role_code: z.string().max(64).optional(),
          difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
          recording_authorized: z.boolean().default(false),
        })
        .safeParse(request.body);
      if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
      const data = await linkageService.launchPracticeFromActivity({
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        displayName: ctx.username,
        courseId: body.data.course_id,
        activityId: Number(request.params.activityId),
        mode: body.data.mode,
        roleCode: body.data.role_code,
        difficulty: body.data.difficulty,
        recordingAuthorized: body.data.recording_authorized,
      });
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  app.post<{ Params: { sessionId: string } }>(
    '/api/v2/edu/linkage/sessions/:sessionId/complete',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const body = z
        .object({
          practice_turns: z.coerce.number().int().min(0).optional(),
          dimension_scores: z.record(z.coerce.number()).optional(),
          evidence: z
            .array(
              z.object({
                quote: z.string(),
                dimension: z.string(),
                comment: z.string(),
              }),
            )
            .optional(),
        })
        .safeParse(request.body ?? {});
      if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
      const data = await linkageService.completeLinkedPractice({
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        sessionId: request.params.sessionId,
        practiceTurns: body.data.practice_turns,
        dimensionScores: body.data.dimension_scores,
        evidence: body.data.evidence,
      });
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  app.delete<{ Params: { sessionId: string } }>(
    '/api/v2/edu/linkage/sessions/:sessionId/media',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const data = await linkageService.deletePracticeMedia(
        ctx.tenantId,
        ctx.userId,
        request.params.sessionId,
      );
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  // TASK-314: Ability Snapshots & Before/After Growth Report
  app.post('/api/v2/edu/ability/snapshots', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const body = z
      .object({
        course_id: z.coerce.number().int().positive(),
        source_type: z.enum([
          'entry_diagnostic',
          'stage_exam',
          'ai_practice',
          'video_practice',
          'final_exam',
        ]),
        source_ref: z.string().max(64).default(''),
        dimension_scores: z.record(z.coerce.number()),
        evidence: z
          .array(
            z.object({
              quote: z.string(),
              dimension: z.string(),
              comment: z.string(),
            }),
          )
          .optional(),
      })
      .safeParse(request.body);
    if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
    const data = await linkageService.recordAbilitySnapshot({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      courseId: body.data.course_id,
      sourceType: body.data.source_type,
      sourceRef: body.data.source_ref,
      rawDimensionScores: body.data.dimension_scores,
      evidence: body.data.evidence,
    });
    return reply.send({ code: 0, message: 'success', data });
  });

  app.get<{ Querystring: { course_id: string } }>(
    '/api/v2/edu/reports/growth',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = Number(request.query.course_id);
      if (!Number.isInteger(courseId) || courseId <= 0) {
        throw new AppError('缺少有效的 course_id', ErrorCode.BAD_REQUEST, 400);
      }
      const data = await linkageService.getGrowthReport(ctx.tenantId, ctx.userId, courseId);
      return reply.send({ code: 0, message: 'success', data });
    },
  );
}
