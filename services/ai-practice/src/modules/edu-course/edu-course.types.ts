import type {
  ActivityCompletionRule,
  ActivityProgressEvaluationInput,
  ActivityRuntimeDescriptor,
  ActivityType,
} from '../edu-activity/activity.types.js';

export type EduCourseStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type EduCourseLevel = 'beginner' | 'standard' | 'advanced' | 'enterprise';
export type EduEnrollmentStatus = 'ENROLLED' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED';
export type EduProgressStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
export type EduRecordEventType =
  'START' | 'HEARTBEAT' | 'PAUSE' | 'RESUME' | 'SUBMIT' | 'COMPLETE' | 'BOOKMARK';

export interface EduCourse {
  id: number;
  tenantId: number;
  courseCode: string;
  title: string;
  subtitle: string;
  cover: string;
  description: string;
  category: string;
  level: EduCourseLevel;
  estimatedHours: number;
  durationDays: number;
  targetAudience: string;
  objectives: string[];
  completionRule: Record<string, unknown>;
  status: EduCourseStatus;
  currentVersion: number;
  publishedVersionId: number | null;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
}

export interface EduCourseModule {
  id: number;
  tenantId: number;
  courseId: number;
  code: string;
  title: string;
  description: string;
  objectives: string[];
  sortOrder: number;
  isRequired: boolean;
  unlockRule: Record<string, unknown> | null;
  estimatedMinutes: number;
}

export interface EduCourseChapter {
  id: number;
  tenantId: number;
  courseId: number;
  moduleId: number;
  title: string;
  description: string;
  sortOrder: number;
  isRequired: boolean;
  estimatedMinutes: number;
}

export interface EduCourseActivity {
  id: number;
  tenantId: number;
  courseId: number;
  moduleId: number;
  chapterId: number;
  activityType: ActivityType;
  title: string;
  objective: string;
  config: Record<string, unknown>;
  completionRule: ActivityCompletionRule;
  scoringRule: Record<string, unknown> | null;
  estimatedMinutes: number;
  isRequired: boolean;
  sortOrder: number;
  versionNo: number;
  status: 'ACTIVE' | 'DISABLED';
}

export interface EduChapterTree extends EduCourseChapter {
  activities: EduCourseActivity[];
}

export interface EduModuleTree extends EduCourseModule {
  chapters: EduChapterTree[];
}

export interface EduCourseTree {
  course: EduCourse;
  modules: EduModuleTree[];
}

export interface EduCourseVersion {
  id: number;
  tenantId: number;
  courseId: number;
  versionNo: number;
  title: string;
  changeNote: string;
  status: 'PUBLISHED' | 'ARCHIVED';
  snapshot: {
    course: Pick<
      EduCourse,
      'id' | 'courseCode' | 'title' | 'subtitle' | 'description' | 'objectives' | 'completionRule'
    >;
    modules: EduModuleTree[];
  };
  publishedBy: number;
  publishedAt: string;
}

export interface EduCourseEnrollment {
  id: number;
  tenantId: number;
  courseId: number;
  courseVersionId: number;
  userId: number;
  status: EduEnrollmentStatus;
  progressPercent: number;
  totalPoints: number;
  lastActivityId: number | null;
  enrolledAt: string;
  pausedAt: string | null;
  resumedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}

export interface EduLearningProgress {
  id: number;
  tenantId: number;
  enrollmentId: number;
  courseId: number;
  courseVersionId: number;
  activityId: number;
  activityType: ActivityType;
  activityTitleSnapshot: string;
  userId: number;
  status: EduProgressStatus;
  progressPercent: number;
  positionSeconds: number;
  spentSeconds: number;
  score: number | null;
  maxScore: number | null;
  attemptsCount: number;
  state: Record<string, unknown> | null;
  completedAt: string | null;
  updatedAt: string;
}

export interface EduLearningRecord {
  id: number;
  tenantId: number;
  enrollmentId: number;
  courseId: number;
  courseVersionId: number;
  activityId: number;
  activityType: ActivityType;
  userId: number;
  eventType: EduRecordEventType;
  payload: Record<string, unknown> | null;
  createdAt: string;
}

export interface EduActivityBookmark {
  id: number;
  tenantId: number;
  userId: number;
  courseId: number;
  activityId: number;
  timestampSeconds: number;
  label: string;
  note: string;
  createdAt: string;
}

export interface CreateEduCourseInput {
  tenantId: number;
  courseCode: string;
  title: string;
  subtitle?: string;
  cover?: string;
  description?: string;
  category?: string;
  level?: EduCourseLevel;
  estimatedHours?: number;
  durationDays?: number;
  targetAudience?: string;
  objectives?: string[];
  completionRule?: Record<string, unknown>;
  createdBy: number;
}

export interface UpdateEduCourseInput {
  title?: string;
  subtitle?: string;
  cover?: string;
  description?: string;
  category?: string;
  level?: EduCourseLevel;
  estimatedHours?: number;
  durationDays?: number;
  targetAudience?: string;
  objectives?: string[];
  completionRule?: Record<string, unknown>;
}

export interface CreateEduModuleInput {
  tenantId: number;
  courseId: number;
  code?: string;
  title: string;
  description?: string;
  objectives?: string[];
  sortOrder?: number;
  isRequired?: boolean;
  unlockRule?: Record<string, unknown> | null;
  estimatedMinutes?: number;
}

export interface UpdateEduModuleInput {
  code?: string;
  title?: string;
  description?: string;
  objectives?: string[];
  sortOrder?: number;
  isRequired?: boolean;
  unlockRule?: Record<string, unknown> | null;
  estimatedMinutes?: number;
}

export interface CreateEduChapterInput {
  tenantId: number;
  courseId: number;
  moduleId: number;
  title: string;
  description?: string;
  sortOrder?: number;
  isRequired?: boolean;
  estimatedMinutes?: number;
}

export interface UpdateEduChapterInput {
  title?: string;
  description?: string;
  sortOrder?: number;
  isRequired?: boolean;
  estimatedMinutes?: number;
}

export interface CreateEduActivityInput {
  tenantId: number;
  courseId: number;
  moduleId: number;
  chapterId: number;
  activityType: ActivityType;
  title: string;
  objective?: string;
  config: Record<string, unknown>;
  completionRule: ActivityCompletionRule;
  scoringRule?: Record<string, unknown> | null;
  estimatedMinutes?: number;
  isRequired?: boolean;
  sortOrder?: number;
}

export interface UpdateEduActivityInput {
  chapterId?: number;
  moduleId?: number;
  title?: string;
  objective?: string;
  config?: Record<string, unknown>;
  completionRule?: ActivityCompletionRule;
  scoringRule?: Record<string, unknown> | null;
  estimatedMinutes?: number;
  isRequired?: boolean;
  sortOrder?: number;
  status?: 'ACTIVE' | 'DISABLED';
}

export interface RecordActivityProgressInput {
  tenantId: number;
  userId: number;
  activityId: number;
  eventType?: EduRecordEventType;
  evaluationInput: ActivityProgressEvaluationInput;
  state?: Record<string, unknown> | null;
}

export interface LearningMapActivityNode {
  activity: EduCourseActivity;
  runtime: ActivityRuntimeDescriptor;
  unlocked: boolean;
  progress: EduLearningProgress | null;
}

export interface LearningMapChapterNode {
  chapter: EduCourseChapter;
  activities: LearningMapActivityNode[];
  completedCount: number;
  totalCount: number;
}

export interface LearningMapModuleNode {
  module: EduCourseModule;
  unlocked: boolean;
  chapters: LearningMapChapterNode[];
  completedCount: number;
  totalCount: number;
  progressPercent: number;
}

export interface LearningMapResult {
  course: EduCourse;
  versionNo: number;
  courseVersionId: number;
  enrollment: EduCourseEnrollment | null;
  modules: LearningMapModuleNode[];
  summary: {
    totalActivities: number;
    completedActivities: number;
    requiredActivities: number;
    completedRequiredActivities: number;
    progressPercent: number;
  };
}
