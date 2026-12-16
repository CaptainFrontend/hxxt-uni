import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { EduEnginesService } from './edu-engines.service.js';
import type { PortfolioSectionKey } from './edu-engines.types.js';

const questionTypeEnum = z.enum([
  'single_choice',
  'multiple_choice',
  'true_false',
  'fill_blank',
  'drag_sort',
  'matching',
  'text_rewrite',
]);

const portfolioSectionEnum = z.enum([
  'job_profile',
  'work_goals',
  'work_achievements',
  'data_evidence',
  'problem_analysis',
  'improvement_plan',
  'report_outline',
  'training_results',
]);

export function registerEduEnginesRoutes(
  app: FastifyInstance,
  engines: EduEnginesService,
  iamService: IamService,
): void {
  // ---------- TASK-306: Question Banks & Interactive Exercises ----------
  app.post('/api/v2/edu/question-banks', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const body = z
      .object({
        course_id: z.coerce.number().int().min(0).default(0),
        name: z.string().min(1).max(160),
        description: z.string().max(1000).optional(),
      })
      .safeParse(request.body);
    if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
    const data = await engines.createQuestionBank({
      tenantId: ctx.tenantId,
      courseId: body.data.course_id,
      name: body.data.name,
      description: body.data.description,
    });
    return reply.send({ code: 0, message: 'success', data });
  });

  app.get<{ Querystring: { course_id?: string } }>(
    '/api/v2/edu/question-banks',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const list = await engines.listQuestionBanks(
        ctx.tenantId,
        request.query.course_id ? Number(request.query.course_id) : undefined,
      );
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  app.post('/api/v2/edu/questions', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const body = z
      .object({
        bank_id: z.coerce.number().int().positive(),
        question_type: questionTypeEnum,
        stem: z.string().min(1),
        options: z.record(z.unknown()).default({}),
        answer: z.record(z.unknown()),
        explanation: z.string().optional(),
        dimension_code: z.string().max(48).optional(),
        difficulty: z.string().max(24).optional(),
        score: z.coerce.number().min(1).max(100).optional(),
      })
      .safeParse(request.body);
    if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
    const data = await engines.createQuestion({
      tenantId: ctx.tenantId,
      bankId: body.data.bank_id,
      questionType: body.data.question_type,
      stem: body.data.stem,
      options: body.data.options,
      answer: body.data.answer,
      explanation: body.data.explanation,
      dimensionCode: body.data.dimension_code,
      difficulty: body.data.difficulty,
      score: body.data.score,
    });
    return reply.send({ code: 0, message: 'success', data });
  });

  app.get<{ Querystring: { bank_id: string } }>('/api/v2/edu/questions', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const bankId = Number(request.query.bank_id);
    if (!Number.isInteger(bankId) || bankId <= 0) {
      throw new AppError('缺少有效的 bank_id', ErrorCode.BAD_REQUEST, 400);
    }
    const list = await engines.listQuestionsByBank(ctx.tenantId, bankId);
    return reply.send({ code: 0, message: 'success', data: { list } });
  });

  app.get<{ Params: { questionId: string } }>(
    '/api/v2/edu/questions/:questionId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const data = await engines.getQuestion(ctx.tenantId, Number(request.params.questionId));
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  app.get<{ Params: { assignmentId: string } }>(
    '/api/v2/edu/assignments/:assignmentId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const data = await engines.getAssignment(ctx.tenantId, Number(request.params.assignmentId));
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  app.get<{ Params: { assessmentId: string } }>(
    '/api/v2/edu/assessments/:assessmentId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const data = await engines.getAssessmentDetail(
        ctx.tenantId,
        Number(request.params.assessmentId),
      );
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  app.post('/api/v2/edu/exercises/submit', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const body = z
      .object({
        course_id: z.coerce.number().int().min(0).default(0),
        activity_id: z.coerce.number().int().min(0).default(0),
        question_id: z.coerce.number().int().positive(),
        user_answer: z.unknown(),
      })
      .safeParse(request.body);
    if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
    const data = await engines.submitExercise({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      courseId: body.data.course_id,
      activityId: body.data.activity_id,
      questionId: body.data.question_id,
      userAnswer: body.data.user_answer,
    });
    return reply.send({ code: 0, message: 'success', data });
  });

  app.get<{ Querystring: { course_id?: string } }>(
    '/api/v2/edu/exercises/wrong-book',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const list = await engines.listWrongQuestions(
        ctx.tenantId,
        ctx.userId,
        request.query.course_id ? Number(request.query.course_id) : undefined,
      );
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  // ---------- TASK-307: Gamification ----------
  app.post('/api/v2/edu/games', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const body = z
      .object({
        course_id: z.coerce.number().int().min(0).default(0),
        game_code: z.string().min(1).max(64),
        title: z.string().min(1).max(160),
        description: z.string().optional(),
        level_no: z.coerce.number().int().min(1).default(1),
        config: z.record(z.unknown()).default({}),
        pass_score: z.coerce.number().int().min(0).max(100).default(60),
        points_reward: z.coerce.number().int().min(0).default(50),
        badge_code: z.string().max(64).nullable().optional(),
        hints: z.array(z.string()).default([]),
      })
      .safeParse(request.body);
    if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
    const data = await engines.upsertGameConfig({
      tenantId: ctx.tenantId,
      courseId: body.data.course_id,
      gameCode: body.data.game_code,
      title: body.data.title,
      description: body.data.description,
      levelNo: body.data.level_no,
      config: body.data.config,
      passScore: body.data.pass_score,
      pointsReward: body.data.points_reward,
      badgeCode: body.data.badge_code,
      hints: body.data.hints,
    });
    return reply.send({ code: 0, message: 'success', data });
  });

  app.get<{ Querystring: { course_id?: string } }>('/api/v2/edu/games', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const list = await engines.listGameConfigs(
      ctx.tenantId,
      request.query.course_id ? Number(request.query.course_id) : undefined,
    );
    return reply.send({ code: 0, message: 'success', data: { list } });
  });

  app.post('/api/v2/edu/games/play', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const body = z
      .object({
        course_id: z.coerce.number().int().min(0).default(0),
        activity_id: z.coerce.number().int().min(0).default(0),
        game_code: z.string().min(1).max(64),
        level_no: z.coerce.number().int().min(1).default(1),
        payload: z.record(z.unknown()).default({}),
        hints_used: z.coerce.number().int().min(0).default(0),
        spent_seconds: z.coerce.number().int().min(0).default(30),
      })
      .safeParse(request.body);
    if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
    const data = await engines.playGame({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      courseId: body.data.course_id,
      activityId: body.data.activity_id,
      gameCode: body.data.game_code,
      levelNo: body.data.level_no,
      payload: body.data.payload,
      hintsUsed: body.data.hints_used,
      spentSeconds: body.data.spent_seconds,
    });
    return reply.send({ code: 0, message: 'success', data });
  });

  app.get<{ Querystring: { course_id?: string } }>(
    '/api/v2/edu/gamification/me',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const data = await engines.getGamificationProfile(
        ctx.tenantId,
        ctx.userId,
        request.query.course_id ? Number(request.query.course_id) : undefined,
      );
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  // ---------- TASK-308: Materials & Assignments ----------
  app.post('/api/v2/edu/materials', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const body = z
      .object({
        course_id: z.coerce.number().int().min(0).default(0),
        title: z.string().min(1).max(160),
        file_type: z.enum(['video', 'audio', 'image', 'pdf', 'ppt', 'doc']),
        file_url: z.string().min(1).max(500),
        preview_url: z.string().max(500).optional(),
        allow_download: z.boolean().optional(),
        allow_online_edit: z.boolean().optional(),
        portfolio_section: z.string().max(64).nullable().optional(),
        content_template: z.record(z.unknown()).nullable().optional(),
      })
      .safeParse(request.body);
    if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
    const data = await engines.createMaterial({
      tenantId: ctx.tenantId,
      courseId: body.data.course_id,
      title: body.data.title,
      fileType: body.data.file_type,
      fileUrl: body.data.file_url,
      previewUrl: body.data.preview_url,
      allowDownload: body.data.allow_download,
      allowOnlineEdit: body.data.allow_online_edit,
      portfolioSection: body.data.portfolio_section,
      contentTemplate: body.data.content_template,
    });
    return reply.send({ code: 0, message: 'success', data });
  });

  app.get<{ Querystring: { course_id?: string } }>(
    '/api/v2/edu/materials',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const list = await engines.listMaterials(
        ctx.tenantId,
        request.query.course_id ? Number(request.query.course_id) : undefined,
      );
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  app.post<{ Params: { materialId: string } }>(
    '/api/v2/edu/materials/:materialId/access',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const body = z
        .object({ action: z.enum(['PREVIEW', 'DOWNLOAD', 'SAVE_DRAFT']) })
        .safeParse(request.body);
      if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
      const data = await engines.accessMaterial({
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        materialId: Number(request.params.materialId),
        action: body.data.action,
      });
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  app.post('/api/v2/edu/assignments', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const body = z
      .object({
        course_id: z.coerce.number().int().min(0).default(0),
        activity_id: z.coerce.number().int().min(0).optional(),
        title: z.string().min(1).max(160),
        assignment_type: z.enum(['text', 'file', 'voice', 'mixed']).default('text'),
        prompt: z.string().min(1),
        rubric: z.array(z.string()).optional(),
        portfolio_section: portfolioSectionEnum.nullable().optional(),
        max_score: z.coerce.number().int().min(1).optional(),
        pass_score: z.coerce.number().int().min(0).optional(),
      })
      .safeParse(request.body);
    if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
    const data = await engines.createAssignment({
      tenantId: ctx.tenantId,
      courseId: body.data.course_id,
      activityId: body.data.activity_id,
      title: body.data.title,
      assignmentType: body.data.assignment_type,
      prompt: body.data.prompt,
      rubric: body.data.rubric,
      portfolioSection: body.data.portfolio_section,
      maxScore: body.data.max_score,
      passScore: body.data.pass_score,
    });
    return reply.send({ code: 0, message: 'success', data });
  });

  app.post<{ Params: { assignmentId: string } }>(
    '/api/v2/edu/assignments/:assignmentId/submit',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const body = z
        .object({
          submission_type: z.enum(['text', 'file', 'voice', 'mixed']).default('text'),
          text_content: z.string().optional(),
          file_url: z.string().max(500).optional(),
          voice_url: z.string().max(500).optional(),
          voice_transcript: z.string().optional(),
          sync_to_portfolio: z.boolean().optional(),
        })
        .safeParse(request.body);
      if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
      const data = await engines.submitAssignment({
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        assignmentId: Number(request.params.assignmentId),
        submissionType: body.data.submission_type,
        textContent: body.data.text_content,
        fileUrl: body.data.file_url,
        voiceUrl: body.data.voice_url,
        voiceTranscript: body.data.voice_transcript,
        syncToPortfolio: body.data.sync_to_portfolio,
      });
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  app.post<{ Params: { submissionId: string } }>(
    '/api/v2/edu/assignment-submissions/:submissionId/grade',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const body = z
        .object({
          score: z.coerce.number().min(0).max(1000),
          feedback: z.string().min(1).max(2000),
        })
        .safeParse(request.body);
      if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
      const data = await engines.gradeAssignmentSubmission({
        tenantId: ctx.tenantId,
        submissionId: Number(request.params.submissionId),
        score: body.data.score,
        feedback: body.data.feedback,
        gradedBy: ctx.userId,
      });
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  // ---------- TASK-309: Assessments ----------
  app.post('/api/v2/edu/assessments', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const body = z
      .object({
        course_id: z.coerce.number().int().min(0).default(0),
        stage: z.enum(['entry_diagnostic', 'chapter_quiz', 'stage_exam', 'final_exam']),
        title: z.string().min(1).max(160),
        description: z.string().optional(),
        question_ids: z.array(z.coerce.number().int().positive()).min(1),
        scoring_rule: z.record(z.unknown()).optional(),
        pass_score: z.coerce.number().int().min(0).max(100).optional(),
        time_limit_seconds: z.coerce.number().int().min(60).optional(),
      })
      .safeParse(request.body);
    if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
    const data = await engines.createAssessment({
      tenantId: ctx.tenantId,
      courseId: body.data.course_id,
      stage: body.data.stage,
      title: body.data.title,
      description: body.data.description,
      questionIds: body.data.question_ids,
      scoringRule: body.data.scoring_rule,
      passScore: body.data.pass_score,
      timeLimitSeconds: body.data.time_limit_seconds,
    });
    return reply.send({ code: 0, message: 'success', data });
  });

  app.get<{ Querystring: { course_id?: string } }>(
    '/api/v2/edu/assessments',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const list = await engines.listAssessments(
        ctx.tenantId,
        request.query.course_id ? Number(request.query.course_id) : undefined,
      );
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  app.post<{ Params: { assessmentId: string } }>(
    '/api/v2/edu/assessments/:assessmentId/submit',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const body = z
        .object({
          answers: z
            .array(
              z.object({
                question_id: z.coerce.number().int().positive(),
                answer: z.unknown(),
              }),
            )
            .min(1),
        })
        .safeParse(request.body);
      if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
      const data = await engines.submitAssessment({
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        assessmentId: Number(request.params.assessmentId),
        answers: body.data.answers.map((a) => ({ questionId: a.question_id, answer: a.answer })),
      });
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  app.get<{ Querystring: { course_id?: string } }>(
    '/api/v2/edu/assessments/attempts/me',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const list = await engines.listAssessmentAttempts(
        ctx.tenantId,
        ctx.userId,
        request.query.course_id ? Number(request.query.course_id) : undefined,
      );
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  // ---------- TASK-310: Learning Portfolio & Consents ----------
  app.get<{ Querystring: { course_id: string; only_authorized?: string } }>(
    '/api/v2/edu/portfolio',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = Number(request.query.course_id || 0);
      const list = await engines.listPortfolioSections(
        ctx.tenantId,
        ctx.userId,
        courseId,
        request.query.only_authorized === 'true',
      );
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  app.put<{ Params: { sectionKey: string } }>(
    '/api/v2/edu/portfolio/:sectionKey',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const secParsed = portfolioSectionEnum.safeParse(request.params.sectionKey);
      if (!secParsed.success) {
        throw new AppError('不支持的个人档案栏目', ErrorCode.BAD_REQUEST, 400);
      }
      const body = z
        .object({
          course_id: z.coerce.number().int().min(0).default(0),
          title: z.string().min(1).max(160),
          content: z.record(z.unknown()),
          source_activity_id: z.coerce.number().int().positive().nullable().optional(),
          change_note: z.string().max(255).optional(),
          ai_authorized: z.boolean().optional(),
        })
        .safeParse(request.body);
      if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
      const data = await engines.upsertPortfolioSection({
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        courseId: body.data.course_id,
        sectionKey: secParsed.data,
        title: body.data.title,
        content: body.data.content,
        sourceActivityId: body.data.source_activity_id,
        changeNote: body.data.change_note,
        aiAuthorized: body.data.ai_authorized,
      });
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  app.get<{ Params: { sectionKey: string }; Querystring: { course_id?: string } }>(
    '/api/v2/edu/portfolio/:sectionKey/versions',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const secParsed = portfolioSectionEnum.safeParse(request.params.sectionKey);
      if (!secParsed.success) {
        throw new AppError('不支持的个人档案栏目', ErrorCode.BAD_REQUEST, 400);
      }
      const list = await engines.listPortfolioVersions(
        ctx.tenantId,
        ctx.userId,
        Number(request.query.course_id || 0),
        secParsed.data as PortfolioSectionKey,
      );
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  app.put<{ Params: { sectionKey: string } }>(
    '/api/v2/edu/portfolio/:sectionKey/authorize',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const secParsed = portfolioSectionEnum.safeParse(request.params.sectionKey);
      if (!secParsed.success) {
        throw new AppError('不支持的个人档案栏目', ErrorCode.BAD_REQUEST, 400);
      }
      const body = z
        .object({
          course_id: z.coerce.number().int().min(0).default(0),
          authorized: z.boolean(),
        })
        .safeParse(request.body);
      if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
      const data = await engines.setPortfolioAuthorization(
        ctx.tenantId,
        ctx.userId,
        body.data.course_id,
        secParsed.data,
        body.data.authorized,
      );
      return reply.send({ code: 0, message: 'success', data });
    },
  );

  app.put('/api/v2/edu/consents', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const body = z
      .object({
        course_id: z.coerce.number().int().min(0).default(0),
        scope: z.enum(['portfolio_ai_context', 'audio_recording', 'video_recording']),
        granted: z.boolean(),
        note: z.string().max(255).optional(),
      })
      .safeParse(request.body);
    if (!body.success) throw new AppError(body.error.message, ErrorCode.BAD_REQUEST, 400);
    const data = await engines.upsertConsent({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      courseId: body.data.course_id,
      scope: body.data.scope,
      granted: body.data.granted,
      note: body.data.note,
    });
    return reply.send({ code: 0, message: 'success', data });
  });

  app.get<{ Querystring: { course_id?: string } }>(
    '/api/v2/edu/consents',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const list = await engines.listConsents(
        ctx.tenantId,
        ctx.userId,
        Number(request.query.course_id || 0),
      );
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );
}
