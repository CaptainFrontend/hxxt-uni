import { AppError, ErrorCode } from '../../common/errors.js';
import type { ActivityRuntimeRegistry } from '../edu-activity/activity-runtime.js';
import type { ActivityCompletionEvaluation } from '../edu-activity/activity.types.js';
import type { EduCourseRepository } from './edu-course.repository.js';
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
  EduCourseTree,
  EduCourseVersion,
  EduLearningProgress,
  EduLearningRecord,
  EduModuleTree,
  LearningMapModuleNode,
  LearningMapResult,
  RecordActivityProgressInput,
  UpdateEduActivityInput,
  UpdateEduChapterInput,
  UpdateEduCourseInput,
  UpdateEduModuleInput,
} from './edu-course.types.js';

export class EduCourseService {
  constructor(
    private readonly repo: EduCourseRepository,
    public readonly activityRuntime: ActivityRuntimeRegistry,
  ) {}

  public async createCourse(input: CreateEduCourseInput): Promise<EduCourse> {
    const existing = await this.repo.findCourseByCode(input.tenantId, input.courseCode);
    if (existing) {
      throw new AppError(`课程编号 ${input.courseCode} 已存在`, ErrorCode.BAD_REQUEST, 409);
    }
    return this.repo.createCourse(input);
  }

  public async listCourses(tenantId: number, status?: EduCourseStatus): Promise<EduCourse[]> {
    return this.repo.listCourses(tenantId, status);
  }

  public async getCourseTree(tenantId: number, courseId: number): Promise<EduCourseTree> {
    const course = await this.repo.findCourseById(tenantId, courseId);
    if (!course) {
      throw new AppError('课程不存在', ErrorCode.NOT_FOUND, 404);
    }
    const [modules, chapters, activities] = await Promise.all([
      this.repo.listModules(tenantId, courseId),
      this.repo.listChaptersByCourse(tenantId, courseId),
      this.repo.listActivitiesByCourse(tenantId, courseId),
    ]);

    const activitiesByChapter = new Map<number, EduCourseActivity[]>();
    for (const act of activities) {
      const list = activitiesByChapter.get(act.chapterId) ?? [];
      list.push(act);
      activitiesByChapter.set(act.chapterId, list);
    }

    const chaptersByModule = new Map<number, EduModuleTree['chapters']>();
    for (const ch of chapters) {
      const list = chaptersByModule.get(ch.moduleId) ?? [];
      list.push({
        ...ch,
        activities: activitiesByChapter.get(ch.id) ?? [],
      });
      chaptersByModule.set(ch.moduleId, list);
    }

    const moduleTree: EduModuleTree[] = modules.map((m) => ({
      ...m,
      chapters: chaptersByModule.get(m.id) ?? [],
    }));

    return { course, modules: moduleTree };
  }

  public async updateCourse(
    tenantId: number,
    courseId: number,
    input: UpdateEduCourseInput,
  ): Promise<EduCourse> {
    const updated = await this.repo.updateCourse(tenantId, courseId, input);
    if (!updated) {
      throw new AppError('课程不存在', ErrorCode.NOT_FOUND, 404);
    }
    return updated;
  }

  public async publishCourse(
    tenantId: number,
    courseId: number,
    publishedBy: number,
    changeNote = '常规发布',
  ): Promise<{ course: EduCourse; version: EduCourseVersion }> {
    const tree = await this.getCourseTree(tenantId, courseId);
    if (tree.modules.length === 0) {
      throw new AppError('课程至少需要包含一个模块才能发布', ErrorCode.BAD_REQUEST, 400);
    }

    const existingVersions = await this.repo.listCourseVersions(tenantId, courseId);
    const nextVersionNo =
      existingVersions.length > 0 ? Math.max(...existingVersions.map((v) => v.versionNo)) + 1 : 1;

    const version = await this.repo.createCourseVersion({
      tenantId,
      courseId,
      versionNo: nextVersionNo,
      title: tree.course.title,
      changeNote,
      publishedBy,
      snapshot: {
        course: {
          id: tree.course.id,
          courseCode: tree.course.courseCode,
          title: tree.course.title,
          subtitle: tree.course.subtitle,
          description: tree.course.description,
          objectives: tree.course.objectives,
          completionRule: tree.course.completionRule,
        },
        modules: tree.modules,
      },
    });

    const updated = await this.repo.updateCoursePublishState(
      tenantId,
      courseId,
      'PUBLISHED',
      nextVersionNo,
      version.id,
    );
    if (!updated) {
      throw new AppError('课程发布状态更新失败', ErrorCode.INTERNAL_ERROR, 500);
    }
    return { course: updated, version };
  }

  public async archiveCourse(tenantId: number, courseId: number): Promise<EduCourse> {
    const course = await this.repo.findCourseById(tenantId, courseId);
    if (!course) {
      throw new AppError('课程不存在', ErrorCode.NOT_FOUND, 404);
    }
    const updated = await this.repo.updateCoursePublishState(
      tenantId,
      courseId,
      'ARCHIVED',
      course.currentVersion,
      course.publishedVersionId,
    );
    if (!updated) {
      throw new AppError('课程下架失败', ErrorCode.INTERNAL_ERROR, 500);
    }
    return updated;
  }

  public async cloneCourse(
    tenantId: number,
    courseId: number,
    newCourseCode: string,
    newTitle: string,
    createdBy: number,
  ): Promise<EduCourseTree> {
    const source = await this.getCourseTree(tenantId, courseId);
    const clonedCourse = await this.createCourse({
      tenantId,
      courseCode: newCourseCode,
      title: newTitle,
      subtitle: source.course.subtitle,
      cover: source.course.cover,
      description: source.course.description,
      category: source.course.category,
      level: source.course.level,
      estimatedHours: source.course.estimatedHours,
      durationDays: source.course.durationDays,
      targetAudience: source.course.targetAudience,
      objectives: source.course.objectives,
      completionRule: source.course.completionRule,
      createdBy,
    });

    for (const mod of source.modules) {
      const clonedMod = await this.repo.createModule({
        tenantId,
        courseId: clonedCourse.id,
        code: mod.code,
        title: mod.title,
        description: mod.description,
        objectives: mod.objectives,
        sortOrder: mod.sortOrder,
        isRequired: mod.isRequired,
        unlockRule: mod.unlockRule,
        estimatedMinutes: mod.estimatedMinutes,
      });

      for (const ch of mod.chapters) {
        const clonedCh = await this.repo.createChapter({
          tenantId,
          courseId: clonedCourse.id,
          moduleId: clonedMod.id,
          title: ch.title,
          description: ch.description,
          sortOrder: ch.sortOrder,
          isRequired: ch.isRequired,
          estimatedMinutes: ch.estimatedMinutes,
        });

        for (const act of ch.activities) {
          await this.repo.createActivity({
            tenantId,
            courseId: clonedCourse.id,
            moduleId: clonedMod.id,
            chapterId: clonedCh.id,
            activityType: act.activityType,
            title: act.title,
            objective: act.objective,
            config: act.config,
            completionRule: act.completionRule,
            scoringRule: act.scoringRule,
            estimatedMinutes: act.estimatedMinutes,
            isRequired: act.isRequired,
            sortOrder: act.sortOrder,
          });
        }
      }
    }

    return this.getCourseTree(tenantId, clonedCourse.id);
  }

  public async listCourseVersions(tenantId: number, courseId: number): Promise<EduCourseVersion[]> {
    const course = await this.repo.findCourseById(tenantId, courseId);
    if (!course) {
      throw new AppError('课程不存在', ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.listCourseVersions(tenantId, courseId);
  }

  public async addModule(input: CreateEduModuleInput): Promise<EduCourseModule> {
    const course = await this.repo.findCourseById(input.tenantId, input.courseId);
    if (!course) {
      throw new AppError('课程不存在', ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.createModule(input);
  }

  public async updateModule(
    tenantId: number,
    moduleId: number,
    input: UpdateEduModuleInput,
  ): Promise<EduCourseModule> {
    const updated = await this.repo.updateModule(tenantId, moduleId, input);
    if (!updated) {
      throw new AppError('模块不存在', ErrorCode.NOT_FOUND, 404);
    }
    return updated;
  }

  public async deleteModule(tenantId: number, moduleId: number): Promise<void> {
    const ok = await this.repo.deleteModule(tenantId, moduleId);
    if (!ok) {
      throw new AppError('模块不存在', ErrorCode.NOT_FOUND, 404);
    }
  }

  public async reorderModules(
    tenantId: number,
    courseId: number,
    orderedIds: number[],
  ): Promise<void> {
    const course = await this.repo.findCourseById(tenantId, courseId);
    if (!course) {
      throw new AppError('课程不存在', ErrorCode.NOT_FOUND, 404);
    }
    await this.repo.reorderModules(tenantId, courseId, orderedIds);
  }

  public async addChapter(
    tenantId: number,
    moduleId: number,
    input: Omit<CreateEduChapterInput, 'tenantId' | 'courseId' | 'moduleId'>,
  ): Promise<EduCourseChapter> {
    const mod = await this.repo.findModuleById(tenantId, moduleId);
    if (!mod) {
      throw new AppError('模块不存在', ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.createChapter({
      tenantId,
      courseId: mod.courseId,
      moduleId: mod.id,
      ...input,
    });
  }

  public async updateChapter(
    tenantId: number,
    chapterId: number,
    input: UpdateEduChapterInput,
  ): Promise<EduCourseChapter> {
    const updated = await this.repo.updateChapter(tenantId, chapterId, input);
    if (!updated) {
      throw new AppError('章节不存在', ErrorCode.NOT_FOUND, 404);
    }
    return updated;
  }

  public async deleteChapter(tenantId: number, chapterId: number): Promise<void> {
    const ok = await this.repo.deleteChapter(tenantId, chapterId);
    if (!ok) {
      throw new AppError('章节不存在', ErrorCode.NOT_FOUND, 404);
    }
  }

  public async reorderChapters(
    tenantId: number,
    moduleId: number,
    orderedIds: number[],
  ): Promise<void> {
    const mod = await this.repo.findModuleById(tenantId, moduleId);
    if (!mod) {
      throw new AppError('模块不存在', ErrorCode.NOT_FOUND, 404);
    }
    await this.repo.reorderChapters(tenantId, moduleId, orderedIds);
  }

  public async addActivity(
    tenantId: number,
    chapterId: number,
    input: Omit<
      CreateEduActivityInput,
      'tenantId' | 'courseId' | 'moduleId' | 'chapterId' | 'completionRule'
    > & {
      completionRule?: Partial<CreateEduActivityInput['completionRule']> | null;
    },
  ): Promise<{ activity: EduCourseActivity; degraded: boolean; warning?: string }> {
    const chapter = await this.repo.findChapterById(tenantId, chapterId);
    if (!chapter) {
      throw new AppError('章节不存在', ErrorCode.NOT_FOUND, 404);
    }

    const validation = this.activityRuntime.validateConfig(input.activityType, input.config);
    if (!validation.valid) {
      throw new AppError(
        `活动配置不符合 ${input.activityType} Schema: ${validation.errors.join('; ')}`,
        ErrorCode.BAD_REQUEST,
        400,
      );
    }

    const completionRule = this.activityRuntime.resolveCompletionRule(
      input.activityType,
      input.completionRule,
    );

    const activity = await this.repo.createActivity({
      tenantId,
      courseId: chapter.courseId,
      moduleId: chapter.moduleId,
      chapterId: chapter.id,
      activityType: input.activityType,
      title: input.title,
      objective: input.objective,
      config: validation.normalizedConfig,
      completionRule,
      scoringRule: input.scoringRule,
      estimatedMinutes: input.estimatedMinutes,
      isRequired: input.isRequired,
      sortOrder: input.sortOrder,
    });

    return {
      activity,
      degraded: validation.degraded,
      warning: validation.warning,
    };
  }

  public async updateActivity(
    tenantId: number,
    activityId: number,
    input: UpdateEduActivityInput,
  ): Promise<{ activity: EduCourseActivity; degraded: boolean; warning?: string }> {
    const existing = await this.repo.findActivityById(tenantId, activityId);
    if (!existing) {
      throw new AppError('教学活动不存在', ErrorCode.NOT_FOUND, 404);
    }

    let degraded = !this.activityRuntime.has(existing.activityType);
    let warning: string | undefined;
    let normalizedConfig = input.config;

    if (input.config !== undefined) {
      const validation = this.activityRuntime.validateConfig(existing.activityType, input.config);
      if (!validation.valid) {
        throw new AppError(
          `活动配置不符合 ${existing.activityType} Schema: ${validation.errors.join('; ')}`,
          ErrorCode.BAD_REQUEST,
          400,
        );
      }
      degraded = validation.degraded;
      warning = validation.warning;
      normalizedConfig = validation.normalizedConfig;
    }

    const updated = await this.repo.updateActivity(tenantId, activityId, {
      ...input,
      config: normalizedConfig,
    });
    if (!updated) {
      throw new AppError('教学活动更新失败', ErrorCode.INTERNAL_ERROR, 500);
    }
    return { activity: updated, degraded, warning };
  }

  public async deleteActivity(tenantId: number, activityId: number): Promise<void> {
    const ok = await this.repo.deleteActivity(tenantId, activityId);
    if (!ok) {
      throw new AppError('教学活动不存在', ErrorCode.NOT_FOUND, 404);
    }
  }

  public async reorderActivities(
    tenantId: number,
    chapterId: number,
    orderedIds: number[],
  ): Promise<void> {
    const chapter = await this.repo.findChapterById(tenantId, chapterId);
    if (!chapter) {
      throw new AppError('章节不存在', ErrorCode.NOT_FOUND, 404);
    }
    await this.repo.reorderActivities(tenantId, chapterId, orderedIds, chapter.moduleId);
  }

  public async enrollCourse(
    tenantId: number,
    userId: number,
    courseId: number,
  ): Promise<EduCourseEnrollment> {
    const course = await this.repo.findCourseById(tenantId, courseId);
    if (!course) {
      throw new AppError('课程不存在', ErrorCode.NOT_FOUND, 404);
    }
    if (course.status !== 'PUBLISHED' || !course.publishedVersionId) {
      throw new AppError('课程尚未发布，暂不可报名', ErrorCode.BAD_REQUEST, 400);
    }
    return this.repo.upsertEnrollment({
      tenantId,
      courseId,
      courseVersionId: course.publishedVersionId,
      userId,
    });
  }

  public async pauseEnrollment(
    tenantId: number,
    userId: number,
    courseId: number,
  ): Promise<EduCourseEnrollment> {
    const enrollment = await this.repo.findEnrollment(tenantId, userId, courseId);
    if (!enrollment) {
      throw new AppError('尚未报名该课程', ErrorCode.NOT_FOUND, 404);
    }
    const updated = await this.repo.updateEnrollmentState(tenantId, enrollment.id, {
      status: 'PAUSED',
      pausedAt: new Date(),
    });
    if (!updated) throw new AppError('暂停课程失败', ErrorCode.INTERNAL_ERROR, 500);
    return updated;
  }

  public async resumeEnrollment(
    tenantId: number,
    userId: number,
    courseId: number,
  ): Promise<EduCourseEnrollment> {
    const enrollment = await this.repo.findEnrollment(tenantId, userId, courseId);
    if (!enrollment) {
      throw new AppError('尚未报名该课程', ErrorCode.NOT_FOUND, 404);
    }
    const nextStatus = enrollment.progressPercent >= 100 ? 'COMPLETED' : 'IN_PROGRESS';
    const updated = await this.repo.updateEnrollmentState(tenantId, enrollment.id, {
      status: nextStatus,
      resumedAt: new Date(),
    });
    if (!updated) throw new AppError('恢复课程失败', ErrorCode.INTERNAL_ERROR, 500);
    return updated;
  }

  public async listMyEnrollments(
    tenantId: number,
    userId: number,
  ): Promise<Array<{ enrollment: EduCourseEnrollment; course: EduCourse | null }>> {
    const enrollments = await this.repo.listEnrollmentsByUser(tenantId, userId);
    const result: Array<{ enrollment: EduCourseEnrollment; course: EduCourse | null }> = [];
    for (const enrollment of enrollments) {
      const course = await this.repo.findCourseById(tenantId, enrollment.courseId);
      result.push({ enrollment, course });
    }
    return result;
  }

  private async resolveModulesForLearner(
    tenantId: number,
    courseId: number,
    enrollment: EduCourseEnrollment | null,
  ): Promise<{
    course: EduCourse;
    versionNo: number;
    courseVersionId: number;
    modules: EduModuleTree[];
  }> {
    const course = await this.repo.findCourseById(tenantId, courseId);
    if (!course) {
      throw new AppError('课程不存在', ErrorCode.NOT_FOUND, 404);
    }

    const targetVersionId = enrollment?.courseVersionId || course.publishedVersionId || 0;
    if (targetVersionId > 0) {
      const version = await this.repo.findCourseVersionById(tenantId, targetVersionId);
      if (version) {
        return {
          course,
          versionNo: version.versionNo,
          courseVersionId: version.id,
          modules: version.snapshot.modules,
        };
      }
    }

    const liveTree = await this.getCourseTree(tenantId, courseId);
    return {
      course: liveTree.course,
      versionNo: liveTree.course.currentVersion,
      courseVersionId: liveTree.course.publishedVersionId ?? 0,
      modules: liveTree.modules,
    };
  }

  public async getLearningMap(
    tenantId: number,
    userId: number,
    courseId: number,
  ): Promise<LearningMapResult> {
    const enrollment = await this.repo.findEnrollment(tenantId, userId, courseId);
    const resolved = await this.resolveModulesForLearner(tenantId, courseId, enrollment);
    const progressList = await this.repo.listLearningProgress(tenantId, userId, courseId);
    const progressMap = new Map<number, EduLearningProgress>();
    for (const p of progressList) {
      progressMap.set(p.activityId, p);
    }

    let totalActivities = 0;
    let completedActivities = 0;
    let requiredActivities = 0;
    let completedRequiredActivities = 0;

    let prevRequiredModuleCompleted = true;
    const moduleNodes: LearningMapModuleNode[] = [];

    for (let mIdx = 0; mIdx < resolved.modules.length; mIdx += 1) {
      const mod = resolved.modules[mIdx]!;
      const unlockMode = (mod.unlockRule as { mode?: string } | null)?.mode ?? 'sequential';
      const moduleUnlocked = mIdx === 0 || unlockMode === 'open' || prevRequiredModuleCompleted;

      let modTotal = 0;
      let modCompleted = 0;
      let modRequired = 0;
      let modRequiredCompleted = 0;

      const chapterNodes = mod.chapters.map((ch) => {
        let chTotal = 0;
        let chCompleted = 0;
        const activityNodes = ch.activities.map((act) => {
          const prog = progressMap.get(act.id) ?? null;
          const isDone = prog?.status === 'COMPLETED';
          totalActivities += 1;
          chTotal += 1;
          modTotal += 1;
          if (isDone) {
            completedActivities += 1;
            chCompleted += 1;
            modCompleted += 1;
          }
          if (act.isRequired) {
            requiredActivities += 1;
            modRequired += 1;
            if (isDone) {
              completedRequiredActivities += 1;
              modRequiredCompleted += 1;
            }
          }
          return {
            activity: act,
            runtime: this.activityRuntime.getDescriptor(act.activityType),
            unlocked: moduleUnlocked,
            progress: prog,
          };
        });

        return {
          chapter: {
            id: ch.id,
            tenantId: ch.tenantId,
            courseId: ch.courseId,
            moduleId: ch.moduleId,
            title: ch.title,
            description: ch.description,
            sortOrder: ch.sortOrder,
            isRequired: ch.isRequired,
            estimatedMinutes: ch.estimatedMinutes,
          },
          activities: activityNodes,
          completedCount: chCompleted,
          totalCount: chTotal,
        };
      });

      const modPercent = modTotal > 0 ? Math.round((modCompleted / modTotal) * 100) : 0;
      moduleNodes.push({
        module: {
          id: mod.id,
          tenantId: mod.tenantId,
          courseId: mod.courseId,
          code: mod.code,
          title: mod.title,
          description: mod.description,
          objectives: mod.objectives,
          sortOrder: mod.sortOrder,
          isRequired: mod.isRequired,
          unlockRule: mod.unlockRule,
          estimatedMinutes: mod.estimatedMinutes,
        },
        unlocked: moduleUnlocked,
        chapters: chapterNodes,
        completedCount: modCompleted,
        totalCount: modTotal,
        progressPercent: modPercent,
      });

      if (mod.isRequired && modRequired > 0) {
        prevRequiredModuleCompleted = modRequiredCompleted >= modRequired;
      }
    }

    const overallPercent =
      requiredActivities > 0
        ? Math.round((completedRequiredActivities / requiredActivities) * 100)
        : totalActivities > 0
          ? Math.round((completedActivities / totalActivities) * 100)
          : 0;

    return {
      course: resolved.course,
      versionNo: resolved.versionNo,
      courseVersionId: resolved.courseVersionId,
      enrollment,
      modules: moduleNodes,
      summary: {
        totalActivities,
        completedActivities,
        requiredActivities,
        completedRequiredActivities,
        progressPercent: overallPercent,
      },
    };
  }

  public async recordActivityProgress(input: RecordActivityProgressInput): Promise<{
    progress: EduLearningProgress;
    evaluation: ActivityCompletionEvaluation;
    enrollment: EduCourseEnrollment;
  }> {
    let activity = await this.repo.findActivityById(input.tenantId, input.activityId);
    let enrollment: EduCourseEnrollment | null = null;

    if (activity) {
      enrollment = await this.repo.findEnrollment(input.tenantId, input.userId, activity.courseId);
      if (!enrollment) {
        enrollment = await this.enrollCourse(input.tenantId, input.userId, activity.courseId);
      }
    } else {
      // Fallback: look up activity in learner's locked course version snapshot so version edits never lose records
      const userEnrollments = await this.repo.listEnrollmentsByUser(input.tenantId, input.userId);
      for (const enr of userEnrollments) {
        if (enr.courseVersionId > 0) {
          const ver = await this.repo.findCourseVersionById(input.tenantId, enr.courseVersionId);
          if (ver) {
            for (const m of ver.snapshot.modules) {
              for (const ch of m.chapters) {
                const found = ch.activities.find((a) => a.id === input.activityId);
                if (found) {
                  activity = found;
                  enrollment = enr;
                  break;
                }
              }
              if (activity) break;
            }
          }
        }
        if (activity) break;
      }
    }

    if (!activity || !enrollment) {
      throw new AppError('教学活动不存在或尚未报名课程', ErrorCode.NOT_FOUND, 404);
    }

    const evaluation = this.activityRuntime.evaluateCompletion(
      activity.activityType,
      input.evaluationInput,
      activity.completionRule,
      activity.config,
    );

    const progress = await this.repo.upsertLearningProgress({
      tenantId: input.tenantId,
      enrollmentId: enrollment.id,
      courseId: activity.courseId,
      courseVersionId: enrollment.courseVersionId,
      activityId: activity.id,
      activityType: activity.activityType,
      activityTitleSnapshot: activity.title,
      userId: input.userId,
      status: evaluation.completed ? 'COMPLETED' : 'IN_PROGRESS',
      progressPercent: evaluation.progressPercent,
      positionSeconds: input.evaluationInput.positionSeconds ?? 0,
      spentSecondsDelta: input.evaluationInput.spentSeconds ?? 0,
      score: input.evaluationInput.score,
      maxScore: input.evaluationInput.maxScore,
      incrementAttempt: Boolean(input.evaluationInput.submitted),
      state: input.state ?? null,
      completedAt: evaluation.completed ? new Date() : null,
    });

    await this.repo.appendLearningRecord({
      tenantId: input.tenantId,
      enrollmentId: enrollment.id,
      courseId: activity.courseId,
      courseVersionId: enrollment.courseVersionId,
      activityId: activity.id,
      activityType: activity.activityType,
      userId: input.userId,
      eventType: input.eventType ?? (evaluation.completed ? 'COMPLETE' : 'HEARTBEAT'),
      payload: {
        progressPercent: evaluation.progressPercent,
        positionSeconds: input.evaluationInput.positionSeconds ?? 0,
        score: input.evaluationInput.score ?? null,
        reason: evaluation.reason,
      },
    });

    const map = await this.getLearningMap(input.tenantId, input.userId, activity.courseId);
    const courseCompleted = map.summary.progressPercent >= 100 && map.summary.totalActivities > 0;
    const updatedEnrollment = await this.repo.updateEnrollmentState(input.tenantId, enrollment.id, {
      status: courseCompleted ? 'COMPLETED' : 'IN_PROGRESS',
      progressPercent: map.summary.progressPercent,
      lastActivityId: activity.id,
      completedAt: courseCompleted ? new Date() : undefined,
    });

    return {
      progress,
      evaluation,
      enrollment: updatedEnrollment ?? enrollment,
    };
  }

  public async listMyRecords(
    tenantId: number,
    userId: number,
    courseId?: number,
    limit = 50,
  ): Promise<EduLearningRecord[]> {
    return this.repo.listLearningRecords(tenantId, userId, courseId, limit);
  }

  public async addBookmark(
    tenantId: number,
    userId: number,
    activityId: number,
    timestampSeconds: number,
    label: string,
    note = '',
  ): Promise<EduActivityBookmark> {
    const activity = await this.repo.findActivityById(tenantId, activityId);
    if (!activity) {
      throw new AppError('教学活动不存在', ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.createBookmark({
      tenantId,
      userId,
      courseId: activity.courseId,
      activityId,
      timestampSeconds,
      label,
      note,
    });
  }

  public async listBookmarks(
    tenantId: number,
    userId: number,
    activityId: number,
  ): Promise<EduActivityBookmark[]> {
    return this.repo.listBookmarks(tenantId, userId, activityId);
  }

  public async deleteBookmark(tenantId: number, userId: number, bookmarkId: number): Promise<void> {
    const ok = await this.repo.deleteBookmark(tenantId, userId, bookmarkId);
    if (!ok) {
      throw new AppError('重点标记不存在', ErrorCode.NOT_FOUND, 404);
    }
  }
}
