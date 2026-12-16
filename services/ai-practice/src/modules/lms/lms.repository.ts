import type {
  CreateLmsChapterInput,
  CreateLmsClassInput,
  CreateLmsCourseInput,
  CreateLmsExamInput,
  CreateLmsPlanInput,
  LmsCertificate,
  LmsClass,
  LmsClassMember,
  LmsCourse,
  LmsCourseChapter,
  LmsExam,
  LmsExamAttempt,
  LmsExamAttemptStatus,
  LmsExamQuestion,
  LmsLearningPlan,
  LmsLearningRecord,
  LmsLearningStatus,
  LmsLearningTask,
} from './lms.types.js';

export interface LmsRepository {
  createCourse(input: CreateLmsCourseInput): Promise<LmsCourse>;
  findCourseById(tenantId: number, courseId: number): Promise<LmsCourse | null>;
  listCourses(tenantId: number): Promise<LmsCourse[]>;
  saveCourseVersionSnapshot(
    courseId: number,
    version: number,
    snapshot: Record<string, unknown>,
  ): Promise<void>;

  createChapter(input: CreateLmsChapterInput): Promise<LmsCourseChapter>;
  listChaptersByCourse(courseId: number): Promise<LmsCourseChapter[]>;

  createClass(input: CreateLmsClassInput): Promise<LmsClass>;
  findClassById(tenantId: number, classId: number): Promise<LmsClass | null>;
  joinClass(classId: number, userId: number): Promise<LmsClassMember>;

  createPlan(
    input: CreateLmsPlanInput,
  ): Promise<{ plan: LmsLearningPlan; tasks: LmsLearningTask[] }>;
  upsertLearningRecord(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    chapterId: number;
    progress: number;
    status: LmsLearningStatus;
  }): Promise<LmsLearningRecord>;
  listLearningRecords(
    tenantId: number,
    userId: number,
    courseId?: number,
  ): Promise<LmsLearningRecord[]>;

  createExam(input: CreateLmsExamInput): Promise<{ exam: LmsExam; questions: LmsExamQuestion[] }>;
  findExamById(tenantId: number, examId: number): Promise<LmsExam | null>;
  listExamQuestions(examId: number): Promise<LmsExamQuestion[]>;
  createExamAttempt(input: {
    tenantId: number;
    examId: number;
    userId: number;
    score: number;
    status: LmsExamAttemptStatus;
    answers: Array<{
      questionId: number;
      answer: string;
      score: number;
      feedback: string;
    }>;
  }): Promise<LmsExamAttempt>;

  issueCertificate(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    certificateNo: string;
  }): Promise<LmsCertificate>;
  findCertificateByNo(certificateNo: string): Promise<LmsCertificate | null>;
}
