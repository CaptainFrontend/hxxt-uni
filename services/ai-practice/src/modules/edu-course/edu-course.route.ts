import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import { completionRuleSchema } from '../edu-activity/activity-runtime.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { EduCourseService } from './edu-course.service.js';

const createCourseSchema = z.object({
  course_code: z.string().min(2).max(64),
  title: z.string().min(1).max(160),
  subtitle: z.string().max(255).optional(),
  cover: z.string().max(500).optional(),
  description: z.string().max(5000).optional(),
  category: z.string().max(100).optional(),
  level: z.enum(['beginner', 'standard', 'advanced', 'enterprise']).optional(),
  estimated_hours: z.coerce.number().min(0.5).max(500).optional(),
  duration_days: z.coerce.number().int().min(1).max(365).optional(),
  target_audience: z.string().max(255).optional(),
  objectives: z.array(z.string()).optional(),
  completion_rule: z.record(z.unknown()).optional(),
});

const updateCourseSchema = createCourseSchema.omit({ course_code: true }).partial();

const createModuleSchema = z.object({
  code: z.string().max(64).optional(),
  title: z.string().min(1).max(160),
  description: z.string().max(2000).optional(),
  objectives: z.array(z.string()).optional(),
  sort_order: z.coerce.number().int().optional(),
  is_required: z.boolean().optional(),
  unlock_rule: z.record(z.unknown()).nullable().optional(),
  estimated_minutes: z.coerce.number().int().min(1).max(1000).optional(),
});

const updateModuleSchema = createModuleSchema.partial();

const createChapterSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(2000).optional(),
  sort_order: z.coerce.number().int().optional(),
  is_required: z.boolean().optional(),
  estimated_minutes: z.coerce.number().int().min(1).max(1000).optional(),
});

const updateChapterSchema = createChapterSchema.partial();

const createActivitySchema = z.object({
  activity_type: z.string().min(1).max(48),
  title: z.string().min(1).max(160),
  objective: z.string().max(500).optional(),
  config: z.record(z.unknown()).default({}),
  completion_rule: completionRuleSchema.partial().nullable().optional(),
  scoring_rule: z.record(z.unknown()).nullable().optional(),
  estimated_minutes: z.coerce.number().int().min(1).max(600).optional(),
  is_required: z.boolean().optional(),
  sort_order: z.coerce.number().int().optional(),
});

const updateActivitySchema = z.object({
  chapter_id: z.coerce.number().int().positive().optional(),
  module_id: z.coerce.number().int().positive().optional(),
  title: z.string().min(1).max(160).optional(),
  objective: z.string().max(500).optional(),
  config: z.record(z.unknown()).optional(),
  completion_rule: completionRuleSchema.optional(),
  scoring_rule: z.record(z.unknown()).nullable().optional(),
  estimated_minutes: z.coerce.number().int().min(1).max(600).optional(),
  is_required: z.boolean().optional(),
  sort_order: z.coerce.number().int().optional(),
  status: z.enum(['ACTIVE', 'DISABLED']).optional(),
});

const reorderSchema = z.object({
  ordered_ids: z.array(z.coerce.number().int().positive()).min(1),
});

const progressSchema = z.object({
  event_type: z
    .enum(['START', 'HEARTBEAT', 'PAUSE', 'RESUME', 'SUBMIT', 'COMPLETE', 'BOOKMARK'])
    .optional(),
  progress_percent: z.coerce.number().min(0).max(100).optional(),
  position_seconds: z.coerce.number().int().min(0).optional(),
  spent_seconds: z.coerce.number().int().min(0).optional(),
  score: z.coerce.number().min(0).max(1000).nullable().optional(),
  max_score: z.coerce.number().min(1).max(1000).nullable().optional(),
  passed: z.boolean().optional(),
  submitted: z.boolean().optional(),
  viewed: z.boolean().optional(),
  downloaded: z.boolean().optional(),
  completed_explicitly: z.boolean().optional(),
  practice_turns: z.coerce.number().int().min(0).optional(),
  state: z.record(z.unknown()).nullable().optional(),
});

const bookmarkSchema = z.object({
  timestamp_seconds: z.coerce.number().int().min(0).default(0),
  label: z.string().min(1).max(120),
  note: z.string().max(500).optional(),
});

function parseId(raw: string, label: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(`无效的${label} ID`, ErrorCode.BAD_REQUEST, 400);
  }
  return id;
}

export function registerEduCourseRoutes(
  app: FastifyInstance,
  eduCourseService: EduCourseService,
  iamService: IamService,
): void {
  // 活动类型目录（含默认完成规则）
  app.get('/api/v2/edu/activity-types', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const list = eduCourseService.activityRuntime.listTypes();
    return reply.send({ code: 0, message: 'success', data: { list } });
  });

  // 课程 CRUD 与版本发布/下架/复制
  app.get<{ Querystring: { status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' } }>(
    '/api/v2/edu/courses',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const list = await eduCourseService.listCourses(ctx.tenantId, request.query.status);
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  app.post('/api/v2/edu/courses', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = createCourseSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`课程参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const course = await eduCourseService.createCourse({
      tenantId: ctx.tenantId,
      courseCode: parsed.data.course_code,
      title: parsed.data.title,
      subtitle: parsed.data.subtitle,
      cover: parsed.data.cover,
      description: parsed.data.description,
      category: parsed.data.category,
      level: parsed.data.level,
      estimatedHours: parsed.data.estimated_hours,
      durationDays: parsed.data.duration_days,
      targetAudience: parsed.data.target_audience,
      objectives: parsed.data.objectives,
      completionRule: parsed.data.completion_rule,
      createdBy: ctx.userId,
    });
    return reply.send({ code: 0, message: 'success', data: course });
  });

  app.get<{ Params: { courseId: string } }>(
    '/api/v2/edu/courses/:courseId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const tree = await eduCourseService.getCourseTree(ctx.tenantId, courseId);
      const versions = await eduCourseService.listCourseVersions(ctx.tenantId, courseId);
      return reply.send({ code: 0, message: 'success', data: { ...tree, versions } });
    },
  );

  app.put<{ Params: { courseId: string } }>(
    '/api/v2/edu/courses/:courseId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const parsed = updateCourseSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`更新课程参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const course = await eduCourseService.updateCourse(ctx.tenantId, courseId, {
        title: parsed.data.title,
        subtitle: parsed.data.subtitle,
        cover: parsed.data.cover,
        description: parsed.data.description,
        category: parsed.data.category,
        level: parsed.data.level,
        estimatedHours: parsed.data.estimated_hours,
        durationDays: parsed.data.duration_days,
        targetAudience: parsed.data.target_audience,
        objectives: parsed.data.objectives,
        completionRule: parsed.data.completion_rule,
      });
      return reply.send({ code: 0, message: 'success', data: course });
    },
  );

  app.post<{ Params: { courseId: string }; Body: { change_note?: string } }>(
    '/api/v2/edu/courses/:courseId/publish',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const changeNote =
        typeof request.body?.change_note === 'string' && request.body.change_note.trim()
          ? request.body.change_note.trim()
          : '版本发布';
      const res = await eduCourseService.publishCourse(
        ctx.tenantId,
        courseId,
        ctx.userId,
        changeNote,
      );
      return reply.send({ code: 0, message: 'success', data: res });
    },
  );

  app.post<{ Params: { courseId: string } }>(
    '/api/v2/edu/courses/:courseId/archive',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const course = await eduCourseService.archiveCourse(ctx.tenantId, courseId);
      return reply.send({ code: 0, message: 'success', data: course });
    },
  );

  app.post<{ Params: { courseId: string }; Body: { course_code?: string; title?: string } }>(
    '/api/v2/edu/courses/:courseId/clone',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const courseCode = String(request.body?.course_code ?? '').trim();
      const title = String(request.body?.title ?? '').trim();
      if (!courseCode || !title) {
        throw new AppError('复制课程需要提供 course_code 和 title', ErrorCode.BAD_REQUEST, 400);
      }
      const cloned = await eduCourseService.cloneCourse(
        ctx.tenantId,
        courseId,
        courseCode,
        title,
        ctx.userId,
      );
      return reply.send({ code: 0, message: 'success', data: cloned });
    },
  );

  app.get<{ Params: { courseId: string } }>(
    '/api/v2/edu/courses/:courseId/versions',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const list = await eduCourseService.listCourseVersions(ctx.tenantId, courseId);
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  // 模块管理
  app.post<{ Params: { courseId: string } }>(
    '/api/v2/edu/courses/:courseId/modules',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const parsed = createModuleSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`模块参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const mod = await eduCourseService.addModule({
        tenantId: ctx.tenantId,
        courseId,
        code: parsed.data.code,
        title: parsed.data.title,
        description: parsed.data.description,
        objectives: parsed.data.objectives,
        sortOrder: parsed.data.sort_order,
        isRequired: parsed.data.is_required,
        unlockRule: parsed.data.unlock_rule,
        estimatedMinutes: parsed.data.estimated_minutes,
      });
      return reply.send({ code: 0, message: 'success', data: mod });
    },
  );

  app.put<{ Params: { moduleId: string } }>(
    '/api/v2/edu/modules/:moduleId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const moduleId = parseId(request.params.moduleId, '模块');
      const parsed = updateModuleSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`更新模块参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const mod = await eduCourseService.updateModule(ctx.tenantId, moduleId, {
        code: parsed.data.code,
        title: parsed.data.title,
        description: parsed.data.description,
        objectives: parsed.data.objectives,
        sortOrder: parsed.data.sort_order,
        isRequired: parsed.data.is_required,
        unlockRule: parsed.data.unlock_rule,
        estimatedMinutes: parsed.data.estimated_minutes,
      });
      return reply.send({ code: 0, message: 'success', data: mod });
    },
  );

  app.delete<{ Params: { moduleId: string } }>(
    '/api/v2/edu/modules/:moduleId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const moduleId = parseId(request.params.moduleId, '模块');
      await eduCourseService.deleteModule(ctx.tenantId, moduleId);
      return reply.send({ code: 0, message: 'success', data: { deleted: true } });
    },
  );

  app.put<{ Params: { courseId: string } }>(
    '/api/v2/edu/courses/:courseId/modules/reorder',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const parsed = reorderSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`排序参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      await eduCourseService.reorderModules(ctx.tenantId, courseId, parsed.data.ordered_ids);
      return reply.send({ code: 0, message: 'success', data: { reordered: true } });
    },
  );

  // 章节管理
  app.post<{ Params: { moduleId: string } }>(
    '/api/v2/edu/modules/:moduleId/chapters',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const moduleId = parseId(request.params.moduleId, '模块');
      const parsed = createChapterSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`章节参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const ch = await eduCourseService.addChapter(ctx.tenantId, moduleId, {
        title: parsed.data.title,
        description: parsed.data.description,
        sortOrder: parsed.data.sort_order,
        isRequired: parsed.data.is_required,
        estimatedMinutes: parsed.data.estimated_minutes,
      });
      return reply.send({ code: 0, message: 'success', data: ch });
    },
  );

  app.put<{ Params: { chapterId: string } }>(
    '/api/v2/edu/chapters/:chapterId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const chapterId = parseId(request.params.chapterId, '章节');
      const parsed = updateChapterSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`更新章节参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const ch = await eduCourseService.updateChapter(ctx.tenantId, chapterId, {
        title: parsed.data.title,
        description: parsed.data.description,
        sortOrder: parsed.data.sort_order,
        isRequired: parsed.data.is_required,
        estimatedMinutes: parsed.data.estimated_minutes,
      });
      return reply.send({ code: 0, message: 'success', data: ch });
    },
  );

  app.delete<{ Params: { chapterId: string } }>(
    '/api/v2/edu/chapters/:chapterId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const chapterId = parseId(request.params.chapterId, '章节');
      await eduCourseService.deleteChapter(ctx.tenantId, chapterId);
      return reply.send({ code: 0, message: 'success', data: { deleted: true } });
    },
  );

  app.put<{ Params: { moduleId: string } }>(
    '/api/v2/edu/modules/:moduleId/chapters/reorder',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const moduleId = parseId(request.params.moduleId, '模块');
      const parsed = reorderSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`排序参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      await eduCourseService.reorderChapters(ctx.tenantId, moduleId, parsed.data.ordered_ids);
      return reply.send({ code: 0, message: 'success', data: { reordered: true } });
    },
  );

  // 教学活动管理
  app.post<{ Params: { chapterId: string } }>(
    '/api/v2/edu/chapters/:chapterId/activities',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const chapterId = parseId(request.params.chapterId, '章节');
      const parsed = createActivitySchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`活动参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const result = await eduCourseService.addActivity(ctx.tenantId, chapterId, {
        activityType: parsed.data.activity_type,
        title: parsed.data.title,
        objective: parsed.data.objective,
        config: parsed.data.config,
        completionRule: parsed.data.completion_rule,
        scoringRule: parsed.data.scoring_rule,
        estimatedMinutes: parsed.data.estimated_minutes,
        isRequired: parsed.data.is_required,
        sortOrder: parsed.data.sort_order,
      });
      return reply.send({ code: 0, message: 'success', data: result });
    },
  );

  app.put<{ Params: { activityId: string } }>(
    '/api/v2/edu/activities/:activityId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const activityId = parseId(request.params.activityId, '活动');
      const parsed = updateActivitySchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`更新活动参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const result = await eduCourseService.updateActivity(ctx.tenantId, activityId, {
        chapterId: parsed.data.chapter_id,
        moduleId: parsed.data.module_id,
        title: parsed.data.title,
        objective: parsed.data.objective,
        config: parsed.data.config,
        completionRule: parsed.data.completion_rule,
        scoringRule: parsed.data.scoring_rule,
        estimatedMinutes: parsed.data.estimated_minutes,
        isRequired: parsed.data.is_required,
        sortOrder: parsed.data.sort_order,
        status: parsed.data.status,
      });
      return reply.send({ code: 0, message: 'success', data: result });
    },
  );

  app.delete<{ Params: { activityId: string } }>(
    '/api/v2/edu/activities/:activityId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const activityId = parseId(request.params.activityId, '活动');
      await eduCourseService.deleteActivity(ctx.tenantId, activityId);
      return reply.send({ code: 0, message: 'success', data: { deleted: true } });
    },
  );

  app.put<{ Params: { chapterId: string } }>(
    '/api/v2/edu/chapters/:chapterId/activities/reorder',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const chapterId = parseId(request.params.chapterId, '章节');
      const parsed = reorderSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`排序参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      await eduCourseService.reorderActivities(ctx.tenantId, chapterId, parsed.data.ordered_ids);
      return reply.send({ code: 0, message: 'success', data: { reordered: true } });
    },
  );

  // 学员报名、暂停、恢复、学习地图、统一进度上报与重点标记
  app.post<{ Params: { courseId: string } }>(
    '/api/v2/edu/courses/:courseId/enroll',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const enrollment = await eduCourseService.enrollCourse(ctx.tenantId, ctx.userId, courseId);
      return reply.send({ code: 0, message: 'success', data: enrollment });
    },
  );

  app.post<{ Params: { courseId: string } }>(
    '/api/v2/edu/courses/:courseId/pause',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const enrollment = await eduCourseService.pauseEnrollment(ctx.tenantId, ctx.userId, courseId);
      return reply.send({ code: 0, message: 'success', data: enrollment });
    },
  );

  app.post<{ Params: { courseId: string } }>(
    '/api/v2/edu/courses/:courseId/resume',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const enrollment = await eduCourseService.resumeEnrollment(
        ctx.tenantId,
        ctx.userId,
        courseId,
      );
      return reply.send({ code: 0, message: 'success', data: enrollment });
    },
  );

  app.get('/api/v2/edu/enrollments/me', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const list = await eduCourseService.listMyEnrollments(ctx.tenantId, ctx.userId);
    return reply.send({ code: 0, message: 'success', data: { list } });
  });

  app.get<{ Params: { courseId: string } }>(
    '/api/v2/edu/courses/:courseId/learning-map',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = parseId(request.params.courseId, '课程');
      const map = await eduCourseService.getLearningMap(ctx.tenantId, ctx.userId, courseId);
      return reply.send({ code: 0, message: 'success', data: map });
    },
  );

  app.post<{ Params: { activityId: string } }>(
    '/api/v2/edu/activities/:activityId/progress',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const activityId = parseId(request.params.activityId, '活动');
      const parsed = progressSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        throw new AppError(`学习进度参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const res = await eduCourseService.recordActivityProgress({
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        activityId,
        eventType: parsed.data.event_type,
        evaluationInput: {
          progressPercent: parsed.data.progress_percent,
          positionSeconds: parsed.data.position_seconds,
          spentSeconds: parsed.data.spent_seconds,
          score: parsed.data.score,
          maxScore: parsed.data.max_score,
          passed: parsed.data.passed,
          submitted: parsed.data.submitted,
          viewed: parsed.data.viewed,
          downloaded: parsed.data.downloaded,
          completedExplicitly: parsed.data.completed_explicitly,
          practiceTurns: parsed.data.practice_turns,
        },
        state: parsed.data.state,
      });
      return reply.send({ code: 0, message: 'success', data: res });
    },
  );

  app.get<{ Querystring: { course_id?: string; limit?: string } }>(
    '/api/v2/edu/records/me',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const courseId = request.query.course_id ? Number(request.query.course_id) : undefined;
      const limit = request.query.limit ? Number(request.query.limit) : 50;
      const list = await eduCourseService.listMyRecords(ctx.tenantId, ctx.userId, courseId, limit);
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  app.post<{ Params: { activityId: string } }>(
    '/api/v2/edu/activities/:activityId/bookmarks',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const activityId = parseId(request.params.activityId, '活动');
      const parsed = bookmarkSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`重点标记参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const bookmark = await eduCourseService.addBookmark(
        ctx.tenantId,
        ctx.userId,
        activityId,
        parsed.data.timestamp_seconds,
        parsed.data.label,
        parsed.data.note,
      );
      return reply.send({ code: 0, message: 'success', data: bookmark });
    },
  );

  app.get<{ Params: { activityId: string } }>(
    '/api/v2/edu/activities/:activityId/bookmarks',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const activityId = parseId(request.params.activityId, '活动');
      const list = await eduCourseService.listBookmarks(ctx.tenantId, ctx.userId, activityId);
      return reply.send({ code: 0, message: 'success', data: { list } });
    },
  );

  app.delete<{ Params: { bookmarkId: string } }>(
    '/api/v2/edu/bookmarks/:bookmarkId',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const bookmarkId = parseId(request.params.bookmarkId, '重点标记');
      await eduCourseService.deleteBookmark(ctx.tenantId, ctx.userId, bookmarkId);
      return reply.send({ code: 0, message: 'success', data: { deleted: true } });
    },
  );
}
