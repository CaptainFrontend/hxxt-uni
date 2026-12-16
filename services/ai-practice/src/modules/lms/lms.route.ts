import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { LmsService } from './lms.service.js';

const createCourseSchema = z.object({
  category_id: z.coerce.number().int().min(0).optional(),
  title: z.string().min(1).max(160),
  cover: z.string().max(500).optional(),
  description: z.string().max(5000).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
});

const createChapterSchema = z.object({
  parent_id: z.coerce.number().int().min(0).optional(),
  title: z.string().min(1).max(160),
  sort: z.coerce.number().int().optional(),
  resource_type: z.enum(['video', 'article', 'practice', 'exam']).optional(),
  resource_ref: z.string().max(255).optional(),
});

const createClassSchema = z.object({
  name: z.string().min(1).max(160),
  course_id: z.coerce.number().int().positive(),
  teacher_id: z.coerce.number().int().min(0).optional(),
});

const createPlanSchema = z.object({
  name: z.string().min(1).max(160),
  start_at: z.string().nullable().optional(),
  end_at: z.string().nullable().optional(),
  completion_rule: z.record(z.unknown()).nullable().optional(),
  course_ids: z.array(z.coerce.number().int().positive()).optional(),
  tasks: z
    .array(
      z.object({
        task_type: z.enum(['course', 'practice', 'exam']),
        resource_id: z.coerce.number().int().positive(),
        deadline: z.string().nullable().optional(),
      }),
    )
    .optional(),
});

const progressSchema = z.object({
  course_id: z.coerce.number().int().positive(),
  chapter_id: z.coerce.number().int().positive(),
  progress: z.coerce.number().min(0).max(100),
});

const createExamSchema = z.object({
  course_id: z.coerce.number().int().positive(),
  name: z.string().min(1).max(160),
  pass_score: z.coerce.number().int().min(1).max(1000),
  duration: z.coerce.number().int().positive().optional(),
  questions: z
    .array(
      z.object({
        question_id: z.coerce.number().int().positive(),
        stem: z.string().min(1),
        correct_answer: z.string().min(1),
        score: z.coerce.number().int().positive(),
        sort: z.coerce.number().int().optional(),
      }),
    )
    .min(1),
});

const submitExamSchema = z.object({
  answers: z
    .array(
      z.object({
        question_id: z.coerce.number().int().positive(),
        answer: z.string(),
      }),
    )
    .min(1),
});

export function registerLmsRoutes(
  app: FastifyInstance,
  lmsService: LmsService,
  iamService: IamService,
): void {
  app.get('/api/v2/lms/courses', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const list = await lmsService.listCourses(ctx.tenantId);
    return reply.send({ code: 0, message: 'success', data: { list } });
  });

  app.post('/api/v2/lms/courses', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = createCourseSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`课程参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const course = await lmsService.createCourse({
      tenantId: ctx.tenantId,
      categoryId: parsed.data.category_id,
      title: parsed.data.title,
      cover: parsed.data.cover,
      description: parsed.data.description,
      status: parsed.data.status,
    });
    return reply.send({ code: 0, message: 'success', data: course });
  });

  app.post<{ Params: { id: string } }>(
    '/api/v2/lms/courses/:id/chapters',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = Number(request.params.id);
      if (!Number.isInteger(courseId) || courseId <= 0) {
        throw new AppError('无效的课程 ID', ErrorCode.BAD_REQUEST, 400);
      }
      const parsed = createChapterSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`章节参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const chapter = await lmsService.addChapter(ctx.tenantId, {
        courseId,
        parentId: parsed.data.parent_id,
        title: parsed.data.title,
        sort: parsed.data.sort,
        resourceType: parsed.data.resource_type,
        resourceRef: parsed.data.resource_ref,
      });
      return reply.send({ code: 0, message: 'success', data: chapter });
    },
  );

  app.get<{ Params: { id: string } }>(
    '/api/v2/lms/courses/:id/chapters',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = Number(request.params.id);
      if (!Number.isInteger(courseId) || courseId <= 0) {
        throw new AppError('无效的课程 ID', ErrorCode.BAD_REQUEST, 400);
      }
      const list = await lmsService.listChapters(ctx.tenantId, courseId);
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  app.post('/api/v2/lms/classes', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = createClassSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`班级参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const cls = await lmsService.createClass({
      tenantId: ctx.tenantId,
      name: parsed.data.name,
      courseId: parsed.data.course_id,
      teacherId: parsed.data.teacher_id ?? ctx.userId,
    });
    return reply.send({ code: 0, message: 'success', data: cls });
  });

  app.post<{ Params: { id: string } }>('/api/v2/lms/classes/:id/join', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const classId = Number(request.params.id);
    if (!Number.isInteger(classId) || classId <= 0) {
      throw new AppError('无效的班级 ID', ErrorCode.BAD_REQUEST, 400);
    }
    const member = await lmsService.joinClass(ctx.tenantId, classId, ctx.userId);
    return reply.send({ code: 0, message: 'success', data: member });
  });

  app.post('/api/v2/lms/plans', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = createPlanSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`学习计划参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const result = await lmsService.createPlan({
      tenantId: ctx.tenantId,
      name: parsed.data.name,
      startAt: parsed.data.start_at,
      endAt: parsed.data.end_at,
      completionRule: parsed.data.completion_rule,
      courseIds: parsed.data.course_ids,
      tasks: parsed.data.tasks?.map((t) => ({
        taskType: t.task_type,
        resourceId: t.resource_id,
        deadline: t.deadline,
      })),
    });
    return reply.send({ code: 0, message: 'success', data: result });
  });

  app.post('/api/v2/lms/progress', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = progressSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`学习进度参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const record = await lmsService.updateProgress({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      courseId: parsed.data.course_id,
      chapterId: parsed.data.chapter_id,
      progress: parsed.data.progress,
    });
    return reply.send({ code: 0, message: 'success', data: record });
  });

  app.get<{ Querystring: { course_id?: string } }>(
    '/api/v2/lms/progress',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = request.query.course_id ? Number(request.query.course_id) : undefined;
      const list = await lmsService.listProgress(ctx.tenantId, ctx.userId, courseId);
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  app.post('/api/v2/lms/exams', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = createExamSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`考试参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const result = await lmsService.createExam({
      tenantId: ctx.tenantId,
      courseId: parsed.data.course_id,
      name: parsed.data.name,
      passScore: parsed.data.pass_score,
      duration: parsed.data.duration,
      questions: parsed.data.questions.map((q) => ({
        questionId: q.question_id,
        stem: q.stem,
        correctAnswer: q.correct_answer,
        score: q.score,
        sort: q.sort,
      })),
    });
    return reply.send({ code: 0, message: 'success', data: result });
  });

  app.post<{ Params: { id: string } }>('/api/v2/lms/exams/:id/submit', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const examId = Number(request.params.id);
    if (!Number.isInteger(examId) || examId <= 0) {
      throw new AppError('无效的考试 ID', ErrorCode.BAD_REQUEST, 400);
    }
    const parsed = submitExamSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`交卷参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const result = await lmsService.submitExam({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      examId,
      answers: parsed.data.answers.map((a) => ({
        questionId: a.question_id,
        answer: a.answer,
      })),
    });
    return reply.send({ code: 0, message: 'success', data: result });
  });

  app.get<{ Params: { certNo: string } }>(
    '/api/v2/lms/certificates/:certNo',
    async (request, reply) => {
      const cert = await lmsService.verifyCertificate(request.params.certNo);
      return reply.send({ code: 0, message: 'success', data: cert });
    },
  );
}
