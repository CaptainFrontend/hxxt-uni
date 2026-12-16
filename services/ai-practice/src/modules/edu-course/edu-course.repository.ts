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
} from './edu-course.types.js';

export interface EduCourseRepository {
  // Courses
  createCourse(input: CreateEduCourseInput): Promise<EduCourse>;
  findCourseById(tenantId: number, courseId: number): Promise<EduCourse | null>;
  findCourseByCode(tenantId: number, courseCode: string): Promise<EduCourse | null>;
  listCourses(tenantId: number, status?: EduCourseStatus): Promise<EduCourse[]>;
  updateCourse(
    tenantId: number,
    courseId: number,
    input: UpdateEduCourseInput,
  ): Promise<EduCourse | null>;
  updateCoursePublishState(
    tenantId: number,
    courseId: number,
    status: EduCourseStatus,
    currentVersion: number,
    publishedVersionId: number | null,
  ): Promise<EduCourse | null>;

  // Versions
  createCourseVersion(input: {
    tenantId: number;
    courseId: number;
    versionNo: number;
    title: string;
    changeNote: string;
    snapshot: EduCourseVersion['snapshot'];
    publishedBy: number;
  }): Promise<EduCourseVersion>;
  findCourseVersionById(tenantId: number, versionId: number): Promise<EduCourseVersion | null>;
  listCourseVersions(tenantId: number, courseId: number): Promise<EduCourseVersion[]>;

  // Modules
  createModule(input: CreateEduModuleInput): Promise<EduCourseModule>;
  findModuleById(tenantId: number, moduleId: number): Promise<EduCourseModule | null>;
  listModules(tenantId: number, courseId: number): Promise<EduCourseModule[]>;
  updateModule(
    tenantId: number,
    moduleId: number,
    input: UpdateEduModuleInput,
  ): Promise<EduCourseModule | null>;
  deleteModule(tenantId: number, moduleId: number): Promise<boolean>;
  reorderModules(tenantId: number, courseId: number, orderedIds: number[]): Promise<void>;

  // Chapters
  createChapter(input: CreateEduChapterInput): Promise<EduCourseChapter>;
  findChapterById(tenantId: number, chapterId: number): Promise<EduCourseChapter | null>;
  listChaptersByCourse(tenantId: number, courseId: number): Promise<EduCourseChapter[]>;
  updateChapter(
    tenantId: number,
    chapterId: number,
    input: UpdateEduChapterInput,
  ): Promise<EduCourseChapter | null>;
  deleteChapter(tenantId: number, chapterId: number): Promise<boolean>;
  reorderChapters(tenantId: number, moduleId: number, orderedIds: number[]): Promise<void>;

  // Activities
  createActivity(input: CreateEduActivityInput): Promise<EduCourseActivity>;
  findActivityById(tenantId: number, activityId: number): Promise<EduCourseActivity | null>;
  listActivitiesByCourse(tenantId: number, courseId: number): Promise<EduCourseActivity[]>;
  updateActivity(
    tenantId: number,
    activityId: number,
    input: UpdateEduActivityInput,
  ): Promise<EduCourseActivity | null>;
  deleteActivity(tenantId: number, activityId: number): Promise<boolean>;
  reorderActivities(
    tenantId: number,
    chapterId: number,
    orderedIds: number[],
    targetModuleId?: number,
  ): Promise<void>;

  // Enrollments & Progress & Records
  upsertEnrollment(input: {
    tenantId: number;
    courseId: number;
    courseVersionId: number;
    userId: number;
  }): Promise<EduCourseEnrollment>;
  findEnrollment(
    tenantId: number,
    userId: number,
    courseId: number,
  ): Promise<EduCourseEnrollment | null>;
  listEnrollmentsByUser(tenantId: number, userId: number): Promise<EduCourseEnrollment[]>;
  updateEnrollmentState(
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
  ): Promise<EduCourseEnrollment | null>;

  upsertLearningProgress(input: {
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
  }): Promise<EduLearningProgress>;
  listLearningProgress(
    tenantId: number,
    userId: number,
    courseId: number,
  ): Promise<EduLearningProgress[]>;

  appendLearningRecord(input: {
    tenantId: number;
    enrollmentId: number;
    courseId: number;
    courseVersionId: number;
    activityId: number;
    activityType: string;
    userId: number;
    eventType: EduRecordEventType;
    payload?: Record<string, unknown> | null;
  }): Promise<EduLearningRecord>;
  listLearningRecords(
    tenantId: number,
    userId: number,
    courseId?: number,
    limit?: number,
  ): Promise<EduLearningRecord[]>;

  // Bookmarks
  createBookmark(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    activityId: number;
    timestampSeconds: number;
    label: string;
    note?: string;
  }): Promise<EduActivityBookmark>;
  listBookmarks(
    tenantId: number,
    userId: number,
    activityId: number,
  ): Promise<EduActivityBookmark[]>;
  deleteBookmark(tenantId: number, userId: number, bookmarkId: number): Promise<boolean>;
}
