import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ActivityRuntimeRegistry } from '../src/modules/edu-activity/activity-runtime.js';
import type { EduCourseRepository } from '../src/modules/edu-course/edu-course.repository.js';
import { EduCourseService } from '../src/modules/edu-course/edu-course.service.js';
import type {
  CreateEduActivityInput,
  CreateEduChapterInput,
  CreateEduCourseInput,
  CreateEduModuleInput,
  EduActivityBookmark,
  EduCourse,
  EduCourseActivity,
  EduCourseChapter,
  EduCourseEnrollment,
  EduCourseModule,
  EduCourseStatus,
  EduCourseVersion,
  EduLearningProgress,
  EduLearningRecord,
  EduRecordEventType,
  UpdateEduActivityInput,
  UpdateEduChapterInput,
  UpdateEduCourseInput,
  UpdateEduModuleInput,
} from '../src/modules/edu-course/edu-course.types.js';

class InMemoryEduCourseRepository implements EduCourseRepository {
  private seq = 1;
  private courses = new Map<number, EduCourse>();
  private versions = new Map<number, EduCourseVersion>();
  private modules = new Map<number, EduCourseModule>();
  private chapters = new Map<number, EduCourseChapter>();
  private activities = new Map<number, EduCourseActivity>();
  private enrollments = new Map<number, EduCourseEnrollment>();
  private progressList = new Map<string, EduLearningProgress>();
  private records: EduLearningRecord[] = [];
  private bookmarks = new Map<number, EduActivityBookmark>();

  private nextId(): number {
    return this.seq++;
  }

  async createCourse(input: CreateEduCourseInput): Promise<EduCourse> {
    const now = new Date().toISOString();
    const course: EduCourse = {
      id: this.nextId(),
      tenantId: input.tenantId,
      courseCode: input.courseCode,
      title: input.title,
      subtitle: input.subtitle ?? '',
      cover: input.cover ?? '',
      description: input.description ?? '',
      category: input.category ?? '通用职场',
      level: input.level ?? 'standard',
      estimatedHours: input.estimatedHours ?? 6,
      durationDays: input.durationDays ?? 7,
      targetAudience: input.targetAudience ?? '',
      objectives: input.objectives ?? [],
      completionRule: input.completionRule ?? {},
      status: 'DRAFT',
      currentVersion: 1,
      publishedVersionId: null,
      createdBy: input.createdBy,
      createdAt: now,
      updatedAt: now,
    };
    this.courses.set(course.id, course);
    return course;
  }

  async findCourseById(tenantId: number, courseId: number): Promise<EduCourse | null> {
    const c = this.courses.get(courseId);
    return c && c.tenantId === tenantId ? c : null;
  }

  async findCourseByCode(tenantId: number, courseCode: string): Promise<EduCourse | null> {
    for (const c of this.courses.values()) {
      if (c.tenantId === tenantId && c.courseCode === courseCode) return c;
    }
    return null;
  }

  async listCourses(tenantId: number, status?: EduCourseStatus): Promise<EduCourse[]> {
    return Array.from(this.courses.values()).filter(
      (c) => c.tenantId === tenantId && (!status || c.status === status),
    );
  }

  async updateCourse(
    tenantId: number,
    courseId: number,
    input: UpdateEduCourseInput,
  ): Promise<EduCourse | null> {
    const c = await this.findCourseById(tenantId, courseId);
    if (!c) return null;
    Object.assign(c, input, { updatedAt: new Date().toISOString() });
    return c;
  }

  async updateCoursePublishState(
    tenantId: number,
    courseId: number,
    status: EduCourseStatus,
    currentVersion: number,
    publishedVersionId: number | null,
  ): Promise<EduCourse | null> {
    const c = await this.findCourseById(tenantId, courseId);
    if (!c) return null;
    c.status = status;
    c.currentVersion = currentVersion;
    c.publishedVersionId = publishedVersionId;
    return c;
  }

  async createCourseVersion(input: {
    tenantId: number;
    courseId: number;
    versionNo: number;
    title: string;
    changeNote: string;
    snapshot: EduCourseVersion['snapshot'];
    publishedBy: number;
  }): Promise<EduCourseVersion> {
    const ver: EduCourseVersion = {
      id: this.nextId(),
      tenantId: input.tenantId,
      courseId: input.courseId,
      versionNo: input.versionNo,
      title: input.title,
      changeNote: input.changeNote,
      status: 'PUBLISHED',
      snapshot: structuredClone(input.snapshot),
      publishedBy: input.publishedBy,
      publishedAt: new Date().toISOString(),
    };
    this.versions.set(ver.id, ver);
    return ver;
  }

  async findCourseVersionById(
    tenantId: number,
    versionId: number,
  ): Promise<EduCourseVersion | null> {
    const v = this.versions.get(versionId);
    return v && v.tenantId === tenantId ? v : null;
  }

  async listCourseVersions(tenantId: number, courseId: number): Promise<EduCourseVersion[]> {
    return Array.from(this.versions.values())
      .filter((v) => v.tenantId === tenantId && v.courseId === courseId)
      .sort((a, b) => b.versionNo - a.versionNo);
  }

  async createModule(input: CreateEduModuleInput): Promise<EduCourseModule> {
    const mod: EduCourseModule = {
      id: this.nextId(),
      tenantId: input.tenantId,
      courseId: input.courseId,
      code: input.code ?? '',
      title: input.title,
      description: input.description ?? '',
      objectives: input.objectives ?? [],
      sortOrder: input.sortOrder ?? 0,
      isRequired: input.isRequired ?? true,
      unlockRule: input.unlockRule ?? null,
      estimatedMinutes: input.estimatedMinutes ?? 30,
    };
    this.modules.set(mod.id, mod);
    return mod;
  }

  async findModuleById(tenantId: number, moduleId: number): Promise<EduCourseModule | null> {
    const m = this.modules.get(moduleId);
    return m && m.tenantId === tenantId ? m : null;
  }

  async listModules(tenantId: number, courseId: number): Promise<EduCourseModule[]> {
    return Array.from(this.modules.values())
      .filter((m) => m.tenantId === tenantId && m.courseId === courseId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  }

  async updateModule(
    tenantId: number,
    moduleId: number,
    input: UpdateEduModuleInput,
  ): Promise<EduCourseModule | null> {
    const m = await this.findModuleById(tenantId, moduleId);
    if (!m) return null;
    Object.assign(m, input);
    return m;
  }

  async deleteModule(tenantId: number, moduleId: number): Promise<boolean> {
    const m = await this.findModuleById(tenantId, moduleId);
    if (!m) return false;
    return this.modules.delete(moduleId);
  }

  async reorderModules(tenantId: number, courseId: number, orderedIds: number[]): Promise<void> {
    orderedIds.forEach((id, idx) => {
      const m = this.modules.get(id);
      if (m && m.tenantId === tenantId && m.courseId === courseId) m.sortOrder = idx + 1;
    });
  }

  async createChapter(input: CreateEduChapterInput): Promise<EduCourseChapter> {
    const ch: EduCourseChapter = {
      id: this.nextId(),
      tenantId: input.tenantId,
      courseId: input.courseId,
      moduleId: input.moduleId,
      title: input.title,
      description: input.description ?? '',
      sortOrder: input.sortOrder ?? 0,
      isRequired: input.isRequired ?? true,
      estimatedMinutes: input.estimatedMinutes ?? 15,
    };
    this.chapters.set(ch.id, ch);
    return ch;
  }

  async findChapterById(tenantId: number, chapterId: number): Promise<EduCourseChapter | null> {
    const ch = this.chapters.get(chapterId);
    return ch && ch.tenantId === tenantId ? ch : null;
  }

  async listChaptersByCourse(tenantId: number, courseId: number): Promise<EduCourseChapter[]> {
    return Array.from(this.chapters.values())
      .filter((ch) => ch.tenantId === tenantId && ch.courseId === courseId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  }

  async updateChapter(
    tenantId: number,
    chapterId: number,
    input: UpdateEduChapterInput,
  ): Promise<EduCourseChapter | null> {
    const ch = await this.findChapterById(tenantId, chapterId);
    if (!ch) return null;
    Object.assign(ch, input);
    return ch;
  }

  async deleteChapter(tenantId: number, chapterId: number): Promise<boolean> {
    const ch = await this.findChapterById(tenantId, chapterId);
    if (!ch) return false;
    return this.chapters.delete(chapterId);
  }

  async reorderChapters(tenantId: number, moduleId: number, orderedIds: number[]): Promise<void> {
    orderedIds.forEach((id, idx) => {
      const ch = this.chapters.get(id);
      if (ch && ch.tenantId === tenantId && ch.moduleId === moduleId) ch.sortOrder = idx + 1;
    });
  }

  async createActivity(input: CreateEduActivityInput): Promise<EduCourseActivity> {
    const act: EduCourseActivity = {
      id: this.nextId(),
      tenantId: input.tenantId,
      courseId: input.courseId,
      moduleId: input.moduleId,
      chapterId: input.chapterId,
      activityType: input.activityType,
      title: input.title,
      objective: input.objective ?? '',
      config: input.config,
      completionRule: input.completionRule,
      scoringRule: input.scoringRule ?? null,
      estimatedMinutes: input.estimatedMinutes ?? 5,
      isRequired: input.isRequired ?? true,
      sortOrder: input.sortOrder ?? 0,
      versionNo: 1,
      status: 'ACTIVE',
    };
    this.activities.set(act.id, act);
    return act;
  }

  async findActivityById(tenantId: number, activityId: number): Promise<EduCourseActivity | null> {
    const a = this.activities.get(activityId);
    return a && a.tenantId === tenantId ? a : null;
  }

  async listActivitiesByCourse(tenantId: number, courseId: number): Promise<EduCourseActivity[]> {
    return Array.from(this.activities.values())
      .filter((a) => a.tenantId === tenantId && a.courseId === courseId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  }

  async updateActivity(
    tenantId: number,
    activityId: number,
    input: UpdateEduActivityInput,
  ): Promise<EduCourseActivity | null> {
    const a = await this.findActivityById(tenantId, activityId);
    if (!a) return null;
    Object.assign(a, input);
    if (input.config) a.versionNo += 1;
    return a;
  }

  async deleteActivity(tenantId: number, activityId: number): Promise<boolean> {
    const a = await this.findActivityById(tenantId, activityId);
    if (!a) return false;
    return this.activities.delete(activityId);
  }

  async reorderActivities(
    tenantId: number,
    chapterId: number,
    orderedIds: number[],
    targetModuleId?: number,
  ): Promise<void> {
    orderedIds.forEach((id, idx) => {
      const a = this.activities.get(id);
      if (a && a.tenantId === tenantId) {
        a.sortOrder = idx + 1;
        a.chapterId = chapterId;
        if (targetModuleId) a.moduleId = targetModuleId;
      }
    });
  }

  async upsertEnrollment(input: {
    tenantId: number;
    courseId: number;
    courseVersionId: number;
    userId: number;
  }): Promise<EduCourseEnrollment> {
    const existing = await this.findEnrollment(input.tenantId, input.userId, input.courseId);
    if (existing) return existing;
    const now = new Date().toISOString();
    const enr: EduCourseEnrollment = {
      id: this.nextId(),
      tenantId: input.tenantId,
      courseId: input.courseId,
      courseVersionId: input.courseVersionId,
      userId: input.userId,
      status: 'ENROLLED',
      progressPercent: 0,
      totalPoints: 0,
      lastActivityId: null,
      enrolledAt: now,
      pausedAt: null,
      resumedAt: null,
      completedAt: null,
      updatedAt: now,
    };
    this.enrollments.set(enr.id, enr);
    return enr;
  }

  async findEnrollment(
    tenantId: number,
    userId: number,
    courseId: number,
  ): Promise<EduCourseEnrollment | null> {
    for (const e of this.enrollments.values()) {
      if (e.tenantId === tenantId && e.userId === userId && e.courseId === courseId) return e;
    }
    return null;
  }

  async listEnrollmentsByUser(tenantId: number, userId: number): Promise<EduCourseEnrollment[]> {
    return Array.from(this.enrollments.values()).filter(
      (e) => e.tenantId === tenantId && e.userId === userId,
    );
  }

  async updateEnrollmentState(
    tenantId: number,
    enrollmentId: number,
    patch: {
      status?: EduCourseEnrollment['status'];
      progressPercent?: number;
      totalPoints?: number;
      lastActivityId?: number | null;
      pausedAt?: Date | null;
      resumedAt?: Date | null;
      completedAt?: Date | null;
    },
  ): Promise<EduCourseEnrollment | null> {
    const e = this.enrollments.get(enrollmentId);
    if (!e || e.tenantId !== tenantId) return null;
    if (patch.status !== undefined) e.status = patch.status;
    if (patch.progressPercent !== undefined) e.progressPercent = patch.progressPercent;
    if (patch.totalPoints !== undefined) e.totalPoints = patch.totalPoints;
    if (patch.lastActivityId !== undefined) e.lastActivityId = patch.lastActivityId;
    if (patch.pausedAt !== undefined) e.pausedAt = patch.pausedAt?.toISOString() ?? null;
    if (patch.resumedAt !== undefined) e.resumedAt = patch.resumedAt?.toISOString() ?? null;
    if (patch.completedAt !== undefined) e.completedAt = patch.completedAt?.toISOString() ?? null;
    e.updatedAt = new Date().toISOString();
    return e;
  }

  async upsertLearningProgress(input: {
    tenantId: number;
    enrollmentId: number;
    courseId: number;
    courseVersionId: number;
    activityId: number;
    activityType: string;
    activityTitleSnapshot: string;
    userId: number;
    status: EduLearningProgress['status'];
    progressPercent: number;
    positionSeconds: number;
    spentSecondsDelta: number;
    score?: number | null;
    maxScore?: number | null;
    incrementAttempt?: boolean;
    state?: Record<string, unknown> | null;
    completedAt?: Date | null;
  }): Promise<EduLearningProgress> {
    const key = `${input.enrollmentId}:${input.activityId}`;
    const existing = this.progressList.get(key);
    const now = new Date().toISOString();
    if (existing) {
      existing.status = existing.status === 'COMPLETED' ? 'COMPLETED' : input.status;
      existing.progressPercent = Math.max(existing.progressPercent, input.progressPercent);
      existing.positionSeconds = input.positionSeconds;
      existing.spentSeconds += Math.max(0, input.spentSecondsDelta);
      if (input.score !== undefined && input.score !== null) {
        existing.score = Math.max(existing.score ?? 0, input.score);
      }
      if (input.incrementAttempt) existing.attemptsCount += 1;
      if (input.state) existing.state = input.state;
      if (!existing.completedAt && input.completedAt) {
        existing.completedAt = input.completedAt.toISOString();
      }
      existing.updatedAt = now;
      return existing;
    }

    const created: EduLearningProgress = {
      id: this.nextId(),
      tenantId: input.tenantId,
      enrollmentId: input.enrollmentId,
      courseId: input.courseId,
      courseVersionId: input.courseVersionId,
      activityId: input.activityId,
      activityType: input.activityType,
      activityTitleSnapshot: input.activityTitleSnapshot,
      userId: input.userId,
      status: input.status,
      progressPercent: input.progressPercent,
      positionSeconds: input.positionSeconds,
      spentSeconds: Math.max(0, input.spentSecondsDelta),
      score: input.score ?? null,
      maxScore: input.maxScore ?? null,
      attemptsCount: input.incrementAttempt ? 1 : 0,
      state: input.state ?? null,
      completedAt: input.completedAt?.toISOString() ?? null,
      updatedAt: now,
    };
    this.progressList.set(key, created);
    return created;
  }

  async listLearningProgress(
    tenantId: number,
    userId: number,
    courseId: number,
  ): Promise<EduLearningProgress[]> {
    return Array.from(this.progressList.values()).filter(
      (p) => p.tenantId === tenantId && p.userId === userId && p.courseId === courseId,
    );
  }

  async appendLearningRecord(input: {
    tenantId: number;
    enrollmentId: number;
    courseId: number;
    courseVersionId: number;
    activityId: number;
    activityType: string;
    userId: number;
    eventType: EduRecordEventType;
    payload?: Record<string, unknown> | null;
  }): Promise<EduLearningRecord> {
    const rec: EduLearningRecord = {
      id: this.nextId(),
      tenantId: input.tenantId,
      enrollmentId: input.enrollmentId,
      courseId: input.courseId,
      courseVersionId: input.courseVersionId,
      activityId: input.activityId,
      activityType: input.activityType,
      userId: input.userId,
      eventType: input.eventType,
      payload: input.payload ?? null,
      createdAt: new Date().toISOString(),
    };
    this.records.push(rec);
    return rec;
  }

  async listLearningRecords(
    tenantId: number,
    userId: number,
    courseId?: number,
    limit = 50,
  ): Promise<EduLearningRecord[]> {
    return this.records
      .filter(
        (r) =>
          r.tenantId === tenantId && r.userId === userId && (!courseId || r.courseId === courseId),
      )
      .slice(-limit)
      .reverse();
  }

  async createBookmark(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    activityId: number;
    timestampSeconds: number;
    label: string;
    note?: string;
  }): Promise<EduActivityBookmark> {
    const bm: EduActivityBookmark = {
      id: this.nextId(),
      tenantId: input.tenantId,
      userId: input.userId,
      courseId: input.courseId,
      activityId: input.activityId,
      timestampSeconds: input.timestampSeconds,
      label: input.label,
      note: input.note ?? '',
      createdAt: new Date().toISOString(),
    };
    this.bookmarks.set(bm.id, bm);
    return bm;
  }

  async listBookmarks(
    tenantId: number,
    userId: number,
    activityId: number,
  ): Promise<EduActivityBookmark[]> {
    return Array.from(this.bookmarks.values()).filter(
      (b) => b.tenantId === tenantId && b.userId === userId && b.activityId === activityId,
    );
  }

  async deleteBookmark(tenantId: number, userId: number, bookmarkId: number): Promise<boolean> {
    const bm = this.bookmarks.get(bookmarkId);
    if (!bm || bm.tenantId !== tenantId || bm.userId !== userId) return false;
    return this.bookmarks.delete(bookmarkId);
  }
}

describe('TASK-301 & TASK-302: Edu Course Model & Activity Runtime', () => {
  it('supports 10 built-in activity schemas, custom registration, and safe unknown-type fallback', () => {
    const runtime = new ActivityRuntimeRegistry();
    expect(runtime.listTypes()).toHaveLength(10);

    // Valid video config
    const videoOk = runtime.validateConfig('video', {
      videoUrl: 'https://cdn.example.com/lesson1.mp4',
      durationSeconds: 300,
      minWatchPercent: 85,
    });
    expect(videoOk.valid).toBe(true);
    expect(videoOk.degraded).toBe(false);

    // Invalid article config (missing content)
    const articleBad = runtime.validateConfig('article', { format: 'markdown' });
    expect(articleBad.valid).toBe(false);
    expect(articleBad.errors.length).toBeGreaterThan(0);

    // Unknown activity type -> safe degradation
    const unknownVal = runtime.validateConfig('future_vr_lab', { room: 'lab-1' });
    expect(unknownVal.valid).toBe(true);
    expect(unknownVal.degraded).toBe(true);
    expect(unknownVal.warning).toContain('安全降级');

    const unknownDesc = runtime.getDescriptor('future_vr_lab');
    expect(unknownDesc.degraded).toBe(true);

    // Extensibility: register custom activity type
    runtime.register({
      type: 'peer_review',
      label: '同伴互评',
      category: 'practice',
      description: '学员互评扩展活动',
      configSchema: z.object({ minReviews: z.number().int().min(1) }),
      defaultCompletionRule: { type: 'submit' },
      evaluateCompletion: (input) => ({
        completed: Boolean(input.submitted),
        progressPercent: input.submitted ? 100 : 0,
        reason: input.submitted ? '互评完成' : '待互评',
      }),
    });
    expect(runtime.has('peer_review')).toBe(true);
    expect(runtime.listTypes()).toHaveLength(11);
  });

  it('creates course, publishes v1, preserves learner history after v2 edits/deletions, and enforces tenant isolation', async () => {
    const repo = new InMemoryEduCourseRepository();
    const runtime = new ActivityRuntimeRegistry();
    const service = new EduCourseService(repo, runtime);

    // 1. Create course + modules + chapters + activities
    const course = await service.createCourse({
      tenantId: 1,
      courseCode: 'COURSE-TEST-001',
      title: '职场述职汇报能力训练营',
      createdBy: 1001,
    });

    const m1 = await service.addModule({
      tenantId: 1,
      courseId: course.id,
      title: '模块1：述职认知',
      sortOrder: 1,
    });
    const m2 = await service.addModule({
      tenantId: 1,
      courseId: course.id,
      title: '模块2：述职结构',
      sortOrder: 2,
    });
    await service.reorderModules(1, course.id, [m2.id, m1.id]);
    const treeReordered = await service.getCourseTree(1, course.id);
    expect(treeReordered.modules[0]!.id).toBe(m2.id);
    await service.reorderModules(1, course.id, [m1.id, m2.id]);

    const c1 = await service.addChapter(1, m1.id, { title: '第1章 述职本质' });
    const c2 = await service.addChapter(1, m2.id, { title: '第1章 金字塔结构' });

    const { activity: videoAct } = await service.addActivity(1, c1.id, {
      activityType: 'video',
      title: '述职与工作总结的区别',
      config: {
        videoUrl: 'https://cdn.example.com/v1.mp4',
        durationSeconds: 200,
        minWatchPercent: 80,
      },
    });

    const { activity: articleAct } = await service.addActivity(1, c2.id, {
      activityType: 'article',
      title: '述职汇报标准结构',
      config: {
        format: 'markdown',
        content: '# 标准结构\n结论先行、数据支撑、问题复盘、未来规划。',
      },
    });

    // 2. Publish v1
    const pub1 = await service.publishCourse(1, course.id, 1001, '首版发布');
    expect(pub1.course.status).toBe('PUBLISHED');
    expect(pub1.version.versionNo).toBe(1);

    // 3. Learner enrolls, pauses, resumes, adds bookmark, and completes videoAct
    const enr = await service.enrollCourse(1, 2001, course.id);
    expect(enr.courseVersionId).toBe(pub1.version.id);

    const paused = await service.pauseEnrollment(1, 2001, course.id);
    expect(paused.status).toBe('PAUSED');
    const resumed = await service.resumeEnrollment(1, 2001, course.id);
    expect(resumed.status).toBe('IN_PROGRESS');

    const bm = await service.addBookmark(
      1,
      2001,
      videoAct.id,
      65,
      '核心差异点',
      '述职面向结果与价值',
    );
    expect(bm.timestampSeconds).toBe(65);
    expect((await service.listBookmarks(1, 2001, videoAct.id)).length).toBe(1);

    // 50% watch -> not yet complete
    const prog50 = await service.recordActivityProgress({
      tenantId: 1,
      userId: 2001,
      activityId: videoAct.id,
      evaluationInput: { positionSeconds: 100, spentSeconds: 100 },
    });
    expect(prog50.evaluation.completed).toBe(false);
    expect(prog50.progress.status).toBe('IN_PROGRESS');

    // 85% watch -> completes videoAct (threshold 80%) and unlocks module 2
    const prog85 = await service.recordActivityProgress({
      tenantId: 1,
      userId: 2001,
      activityId: videoAct.id,
      evaluationInput: { positionSeconds: 170, spentSeconds: 70 },
    });
    expect(prog85.evaluation.completed).toBe(true);
    expect(prog85.progress.status).toBe('COMPLETED');
    expect(prog85.enrollment.progressPercent).toBe(50);

    // 4. Admin deletes videoAct and publishes v2 — learner in v1 must NOT lose progress!
    await service.deleteActivity(1, videoAct.id);
    const pub2 = await service.publishCourse(1, course.id, 1001, 'v2 移除旧视频');
    expect(pub2.version.versionNo).toBe(2);

    const mapAfterV2 = await service.getLearningMap(1, 2001, course.id);
    expect(mapAfterV2.versionNo).toBe(1);
    expect(mapAfterV2.summary.completedActivities).toBe(1);
    expect(mapAfterV2.modules[1]!.unlocked).toBe(true);

    // Learner completes articleAct -> course completed!
    const doneArticle = await service.recordActivityProgress({
      tenantId: 1,
      userId: 2001,
      activityId: articleAct.id,
      evaluationInput: { progressPercent: 100, spentSeconds: 30, viewed: true },
    });
    expect(doneArticle.enrollment.status).toBe('COMPLETED');
    expect(doneArticle.enrollment.progressPercent).toBe(100);

    // 5. Archive course prevents new enrollments while preserving records
    await service.archiveCourse(1, course.id);
    await expect(service.enrollCourse(1, 2002, course.id)).rejects.toThrow('尚未发布');
    expect((await service.listMyRecords(1, 2001, course.id)).length).toBeGreaterThanOrEqual(3);

    // 6. Multi-tenant isolation
    await expect(service.getCourseTree(2, course.id)).rejects.toThrow('课程不存在');
  });
});
