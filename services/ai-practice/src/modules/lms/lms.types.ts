export type LmsCourseStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type LmsResourceType = 'video' | 'article' | 'practice' | 'exam';
export type LmsTaskType = 'course' | 'practice' | 'exam';
export type LmsLearningStatus = 'IN_PROGRESS' | 'COMPLETED';
export type LmsExamAttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'PASSED' | 'FAILED';

export interface LmsCourse {
  id: number;
  tenantId: number;
  categoryId: number;
  title: string;
  cover: string;
  description: string;
  status: LmsCourseStatus;
  version: number;
  createdAt: string;
}

export interface LmsCourseChapter {
  id: number;
  courseId: number;
  parentId: number;
  title: string;
  sort: number;
  resourceType: LmsResourceType;
  resourceRef: string;
}

export interface LmsClass {
  id: number;
  tenantId: number;
  name: string;
  courseId: number;
  teacherId: number;
  status: number;
}

export interface LmsClassMember {
  id: number;
  classId: number;
  userId: number;
  status: number;
  joinedAt: string;
}

export interface LmsLearningPlan {
  id: number;
  tenantId: number;
  name: string;
  startAt: string | null;
  endAt: string | null;
  completionRule: Record<string, unknown> | null;
}

export interface LmsLearningTask {
  id: number;
  planId: number;
  taskType: LmsTaskType;
  resourceId: number;
  deadline: string | null;
}

export interface LmsLearningRecord {
  id: number;
  tenantId: number;
  userId: number;
  courseId: number;
  chapterId: number;
  progress: number;
  status: LmsLearningStatus;
  updatedAt: string;
}

export interface LmsExam {
  id: number;
  tenantId: number;
  courseId: number;
  name: string;
  passScore: number;
  duration: number;
}

export interface LmsExamQuestion {
  id: number;
  examId: number;
  questionId: number;
  stem: string;
  correctAnswer: string;
  score: number;
  sort: number;
}

export interface LmsExamAttempt {
  id: number;
  tenantId: number;
  examId: number;
  userId: number;
  score: number;
  status: LmsExamAttemptStatus;
  createdAt: string;
}

export interface LmsCertificate {
  id: number;
  tenantId: number;
  userId: number;
  courseId: number;
  certificateNo: string;
  issuedAt: string;
}

export interface CreateLmsCourseInput {
  tenantId: number;
  categoryId?: number;
  title: string;
  cover?: string;
  description?: string;
  status?: LmsCourseStatus;
}

export interface CreateLmsChapterInput {
  courseId: number;
  parentId?: number;
  title: string;
  sort?: number;
  resourceType?: LmsResourceType;
  resourceRef?: string;
}

export interface CreateLmsClassInput {
  tenantId: number;
  name: string;
  courseId: number;
  teacherId?: number;
}

export interface CreateLmsPlanInput {
  tenantId: number;
  name: string;
  startAt?: string | null;
  endAt?: string | null;
  completionRule?: Record<string, unknown> | null;
  courseIds?: number[];
  tasks?: Array<{
    taskType: LmsTaskType;
    resourceId: number;
    deadline?: string | null;
  }>;
}

export interface UpdateLearningProgressInput {
  tenantId: number;
  userId: number;
  courseId: number;
  chapterId: number;
  progress: number;
}

export interface CreateLmsExamInput {
  tenantId: number;
  courseId: number;
  name: string;
  passScore: number;
  duration?: number;
  questions: Array<{
    questionId: number;
    stem: string;
    correctAnswer: string;
    score: number;
    sort?: number;
  }>;
}

export interface SubmitExamInput {
  tenantId: number;
  userId: number;
  examId: number;
  answers: Array<{
    questionId: number;
    answer: string;
  }>;
}

export interface SubmitExamResult {
  attempt: LmsExamAttempt;
  totalScore: number;
  passScore: number;
  passed: boolean;
  certificate: LmsCertificate | null;
}
