import crypto from 'node:crypto';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { LmsRepository } from './lms.repository.js';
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
  LmsExamQuestion,
  LmsLearningPlan,
  LmsLearningRecord,
  LmsLearningTask,
  SubmitExamInput,
  SubmitExamResult,
  UpdateLearningProgressInput,
} from './lms.types.js';

export class LmsService {
  public constructor(private readonly repo: LmsRepository) {}

  public async createCourse(input: CreateLmsCourseInput): Promise<LmsCourse> {
    if (!input.title.trim()) {
      throw new AppError('课程标题不能为空', ErrorCode.BAD_REQUEST, 400);
    }
    const course = await this.repo.createCourse({
      ...input,
      title: input.title.trim(),
    });
    await this.repo.saveCourseVersionSnapshot(course.id, course.version, {
      title: course.title,
      description: course.description,
      status: course.status,
      snapshotAt: new Date().toISOString(),
    });
    return course;
  }

  public async listCourses(tenantId: number): Promise<LmsCourse[]> {
    return this.repo.listCourses(tenantId);
  }

  public async addChapter(
    tenantId: number,
    input: CreateLmsChapterInput,
  ): Promise<LmsCourseChapter> {
    const course = await this.repo.findCourseById(tenantId, input.courseId);
    if (!course) {
      throw new AppError('课程不存在或无权访问', ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.createChapter(input);
  }

  public async listChapters(tenantId: number, courseId: number): Promise<LmsCourseChapter[]> {
    const course = await this.repo.findCourseById(tenantId, courseId);
    if (!course) {
      throw new AppError('课程不存在或无权访问', ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.listChaptersByCourse(courseId);
  }

  public async createClass(input: CreateLmsClassInput): Promise<LmsClass> {
    const course = await this.repo.findCourseById(input.tenantId, input.courseId);
    if (!course) {
      throw new AppError('关联课程不存在或无权访问', ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.createClass(input);
  }

  public async joinClass(
    tenantId: number,
    classId: number,
    userId: number,
  ): Promise<LmsClassMember> {
    const cls = await this.repo.findClassById(tenantId, classId);
    if (!cls) {
      throw new AppError('班级不存在或无权访问', ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.joinClass(classId, userId);
  }

  public async createPlan(
    input: CreateLmsPlanInput,
  ): Promise<{ plan: LmsLearningPlan; tasks: LmsLearningTask[] }> {
    if (!input.name.trim()) {
      throw new AppError('学习计划名称不能为空', ErrorCode.BAD_REQUEST, 400);
    }
    return this.repo.createPlan({
      ...input,
      name: input.name.trim(),
    });
  }

  public async updateProgress(input: UpdateLearningProgressInput): Promise<LmsLearningRecord> {
    const clampedProgress = Math.max(0, Math.min(100, Math.round(input.progress)));
    const status = clampedProgress >= 100 ? 'COMPLETED' : 'IN_PROGRESS';
    return this.repo.upsertLearningRecord({
      tenantId: input.tenantId,
      userId: input.userId,
      courseId: input.courseId,
      chapterId: input.chapterId,
      progress: clampedProgress,
      status,
    });
  }

  public async listProgress(
    tenantId: number,
    userId: number,
    courseId?: number,
  ): Promise<LmsLearningRecord[]> {
    return this.repo.listLearningRecords(tenantId, userId, courseId);
  }

  public async createExam(
    input: CreateLmsExamInput,
  ): Promise<{ exam: LmsExam; questions: LmsExamQuestion[] }> {
    const course = await this.repo.findCourseById(input.tenantId, input.courseId);
    if (!course) {
      throw new AppError('考试关联课程不存在', ErrorCode.NOT_FOUND, 404);
    }
    if (input.questions.length === 0) {
      throw new AppError('考试题目不能为空', ErrorCode.BAD_REQUEST, 400);
    }
    return this.repo.createExam(input);
  }

  public async submitExam(input: SubmitExamInput): Promise<SubmitExamResult> {
    const exam = await this.repo.findExamById(input.tenantId, input.examId);
    if (!exam) {
      throw new AppError('考试不存在或无权访问', ErrorCode.NOT_FOUND, 404);
    }
    const questions = await this.repo.listExamQuestions(exam.id);
    const answerMap = new Map<number, string>();
    for (const ans of input.answers) {
      answerMap.set(ans.questionId, ans.answer.trim());
    }

    let totalScore = 0;
    const gradedAnswers = questions.map((q) => {
      const userAnswer = answerMap.get(q.questionId) ?? '';
      const isCorrect =
        userAnswer.toLowerCase() === q.correctAnswer.trim().toLowerCase() && userAnswer.length > 0;
      const earned = isCorrect ? q.score : 0;
      totalScore += earned;
      return {
        questionId: q.questionId,
        answer: userAnswer,
        score: earned,
        feedback: isCorrect ? '回答正确' : `参考答案: ${q.correctAnswer}`,
      };
    });

    const passed = totalScore >= exam.passScore;
    const attempt = await this.repo.createExamAttempt({
      tenantId: input.tenantId,
      examId: exam.id,
      userId: input.userId,
      score: totalScore,
      status: passed ? 'PASSED' : 'FAILED',
      answers: gradedAnswers,
    });

    let certificate: LmsCertificate | null = null;
    if (passed) {
      const certNo = `HXXT-${exam.courseId}-${input.userId}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      certificate = await this.repo.issueCertificate({
        tenantId: input.tenantId,
        userId: input.userId,
        courseId: exam.courseId,
        certificateNo: certNo,
      });
    }

    return {
      attempt,
      totalScore,
      passScore: exam.passScore,
      passed,
      certificate,
    };
  }

  public async verifyCertificate(certificateNo: string): Promise<LmsCertificate> {
    const cert = await this.repo.findCertificateByNo(certificateNo.trim());
    if (!cert) {
      throw new AppError('未找到对应的有效证书', ErrorCode.NOT_FOUND, 404);
    }
    return cert;
  }
}
