import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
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
  LmsCourseStatus,
  LmsExam,
  LmsExamAttempt,
  LmsExamAttemptStatus,
  LmsExamQuestion,
  LmsLearningPlan,
  LmsLearningRecord,
  LmsLearningStatus,
  LmsLearningTask,
  LmsResourceType,
  LmsTaskType,
} from './lms.types.js';

interface CourseRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  category_id: number;
  title: string;
  cover: string;
  description: string | null;
  status: LmsCourseStatus;
  version: number;
  created_at: Date | string;
}

interface ChapterRow extends RowDataPacket {
  id: number;
  course_id: number;
  parent_id: number;
  title: string;
  sort: number;
  resource_type: LmsResourceType;
  resource_ref: string;
}

interface ClassRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  name: string;
  course_id: number;
  teacher_id: number;
  status: number;
}

interface ClassMemberRow extends RowDataPacket {
  id: number;
  class_id: number;
  user_id: number;
  status: number;
  joined_at: Date | string;
}

interface RecordRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  user_id: number;
  course_id: number;
  chapter_id: number;
  progress: number;
  status: LmsLearningStatus;
  updated_at: Date | string;
}

interface ExamRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  course_id: number;
  name: string;
  pass_score: number;
  duration: number;
}

interface ExamQuestionRow extends RowDataPacket {
  id: number;
  exam_id: number;
  question_id: number;
  stem: string;
  correct_answer: string;
  score: number;
  sort: number;
}

interface CertificateRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  user_id: number;
  course_id: number;
  certificate_no: string;
  issued_at: Date | string;
}

function toIsoString(val: Date | string): string {
  return val instanceof Date ? val.toISOString() : String(val);
}

export class MysqlLmsRepository implements LmsRepository {
  public constructor(private readonly pool: Pool) {}

  public async createCourse(input: CreateLmsCourseInput): Promise<LmsCourse> {
    const status: LmsCourseStatus = input.status ?? 'PUBLISHED';
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO lms_courses (tenant_id, category_id, title, cover, description, status, version)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [
        input.tenantId,
        input.categoryId ?? 0,
        input.title,
        input.cover ?? '',
        input.description ?? '',
        status,
      ],
    );
    return {
      id: Number(result.insertId),
      tenantId: input.tenantId,
      categoryId: input.categoryId ?? 0,
      title: input.title,
      cover: input.cover ?? '',
      description: input.description ?? '',
      status,
      version: 1,
      createdAt: new Date().toISOString(),
    };
  }

  public async findCourseById(tenantId: number, courseId: number): Promise<LmsCourse | null> {
    const [rows] = await this.pool.query<CourseRow[]>(
      `SELECT id, tenant_id, category_id, title, cover, description, status, version, created_at
       FROM lms_courses
       WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL
       LIMIT 1`,
      [courseId, tenantId],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }
    return {
      id: Number(row.id),
      tenantId: Number(row.tenant_id),
      categoryId: Number(row.category_id),
      title: row.title,
      cover: row.cover,
      description: row.description ?? '',
      status: row.status,
      version: Number(row.version),
      createdAt: toIsoString(row.created_at),
    };
  }

  public async listCourses(tenantId: number): Promise<LmsCourse[]> {
    const [rows] = await this.pool.query<CourseRow[]>(
      `SELECT id, tenant_id, category_id, title, cover, description, status, version, created_at
       FROM lms_courses
       WHERE tenant_id = ? AND deleted_at IS NULL
       ORDER BY id DESC`,
      [tenantId],
    );
    return rows.map((row) => ({
      id: Number(row.id),
      tenantId: Number(row.tenant_id),
      categoryId: Number(row.category_id),
      title: row.title,
      cover: row.cover,
      description: row.description ?? '',
      status: row.status,
      version: Number(row.version),
      createdAt: toIsoString(row.created_at),
    }));
  }

  public async saveCourseVersionSnapshot(
    courseId: number,
    version: number,
    snapshot: Record<string, unknown>,
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO lms_course_versions (course_id, version, content_snapshot)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE content_snapshot = VALUES(content_snapshot)`,
      [courseId, version, JSON.stringify(snapshot)],
    );
  }

  public async createChapter(input: CreateLmsChapterInput): Promise<LmsCourseChapter> {
    const resourceType: LmsResourceType = input.resourceType ?? 'video';
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO lms_course_chapters (course_id, parent_id, title, sort, resource_type, resource_ref)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        input.courseId,
        input.parentId ?? 0,
        input.title,
        input.sort ?? 0,
        resourceType,
        input.resourceRef ?? '',
      ],
    );
    return {
      id: Number(result.insertId),
      courseId: input.courseId,
      parentId: input.parentId ?? 0,
      title: input.title,
      sort: input.sort ?? 0,
      resourceType,
      resourceRef: input.resourceRef ?? '',
    };
  }

  public async listChaptersByCourse(courseId: number): Promise<LmsCourseChapter[]> {
    const [rows] = await this.pool.query<ChapterRow[]>(
      `SELECT id, course_id, parent_id, title, sort, resource_type, resource_ref
       FROM lms_course_chapters
       WHERE course_id = ?
       ORDER BY sort ASC, id ASC`,
      [courseId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      courseId: Number(r.course_id),
      parentId: Number(r.parent_id),
      title: r.title,
      sort: Number(r.sort),
      resourceType: r.resource_type,
      resourceRef: r.resource_ref,
    }));
  }

  public async createClass(input: CreateLmsClassInput): Promise<LmsClass> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO lms_classes (tenant_id, name, course_id, teacher_id, status)
       VALUES (?, ?, ?, ?, 1)`,
      [input.tenantId, input.name, input.courseId, input.teacherId ?? 0],
    );
    return {
      id: Number(result.insertId),
      tenantId: input.tenantId,
      name: input.name,
      courseId: input.courseId,
      teacherId: input.teacherId ?? 0,
      status: 1,
    };
  }

  public async findClassById(tenantId: number, classId: number): Promise<LmsClass | null> {
    const [rows] = await this.pool.query<ClassRow[]>(
      `SELECT id, tenant_id, name, course_id, teacher_id, status
       FROM lms_classes
       WHERE id = ? AND tenant_id = ?
       LIMIT 1`,
      [classId, tenantId],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }
    return {
      id: Number(row.id),
      tenantId: Number(row.tenant_id),
      name: row.name,
      courseId: Number(row.course_id),
      teacherId: Number(row.teacher_id),
      status: Number(row.status),
    };
  }

  public async joinClass(classId: number, userId: number): Promise<LmsClassMember> {
    await this.pool.query(
      `INSERT INTO lms_class_members (class_id, user_id, status)
       VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE status = 1`,
      [classId, userId],
    );
    const [rows] = await this.pool.query<ClassMemberRow[]>(
      `SELECT id, class_id, user_id, status, joined_at
       FROM lms_class_members
       WHERE class_id = ? AND user_id = ?
       LIMIT 1`,
      [classId, userId],
    );
    const row = rows[0];
    if (!row) {
      throw new Error('Failed to load joined class member');
    }
    return {
      id: Number(row.id),
      classId: Number(row.class_id),
      userId: Number(row.user_id),
      status: Number(row.status),
      joinedAt: toIsoString(row.joined_at),
    };
  }

  public async createPlan(
    input: CreateLmsPlanInput,
  ): Promise<{ plan: LmsLearningPlan; tasks: LmsLearningTask[] }> {
    const [planResult] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO lms_learning_plans (tenant_id, name, start_at, end_at, completion_rule)
       VALUES (?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.name,
        input.startAt ?? null,
        input.endAt ?? null,
        input.completionRule ? JSON.stringify(input.completionRule) : null,
      ],
    );
    const planId = Number(planResult.insertId);

    for (const courseId of input.courseIds ?? []) {
      await this.pool.query(
        `INSERT IGNORE INTO lms_plan_courses (plan_id, course_id, required) VALUES (?, ?, 1)`,
        [planId, courseId],
      );
    }

    const tasks: LmsLearningTask[] = [];
    for (const task of input.tasks ?? []) {
      const [taskResult] = await this.pool.query<ResultSetHeader>(
        `INSERT INTO lms_learning_tasks (plan_id, task_type, resource_id, deadline)
         VALUES (?, ?, ?, ?)`,
        [planId, task.taskType, task.resourceId, task.deadline ?? null],
      );
      tasks.push({
        id: Number(taskResult.insertId),
        planId,
        taskType: task.taskType as LmsTaskType,
        resourceId: task.resourceId,
        deadline: task.deadline ?? null,
      });
    }

    return {
      plan: {
        id: planId,
        tenantId: input.tenantId,
        name: input.name,
        startAt: input.startAt ?? null,
        endAt: input.endAt ?? null,
        completionRule: input.completionRule ?? null,
      },
      tasks,
    };
  }

  public async upsertLearningRecord(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    chapterId: number;
    progress: number;
    status: LmsLearningStatus;
  }): Promise<LmsLearningRecord> {
    await this.pool.query(
      `INSERT INTO lms_learning_records (tenant_id, user_id, course_id, chapter_id, progress, status)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         progress = GREATEST(progress, VALUES(progress)),
         status = IF(GREATEST(progress, VALUES(progress)) >= 100, 'COMPLETED', VALUES(status))`,
      [input.tenantId, input.userId, input.courseId, input.chapterId, input.progress, input.status],
    );

    const [rows] = await this.pool.query<RecordRow[]>(
      `SELECT id, tenant_id, user_id, course_id, chapter_id, progress, status, updated_at
       FROM lms_learning_records
       WHERE user_id = ? AND course_id = ? AND chapter_id = ?
       LIMIT 1`,
      [input.userId, input.courseId, input.chapterId],
    );
    const row = rows[0];
    if (!row) {
      throw new Error('Failed to load learning record');
    }
    return {
      id: Number(row.id),
      tenantId: Number(row.tenant_id),
      userId: Number(row.user_id),
      courseId: Number(row.course_id),
      chapterId: Number(row.chapter_id),
      progress: Number(row.progress),
      status: row.status,
      updatedAt: toIsoString(row.updated_at),
    };
  }

  public async listLearningRecords(
    tenantId: number,
    userId: number,
    courseId?: number,
  ): Promise<LmsLearningRecord[]> {
    const sql = courseId
      ? `SELECT id, tenant_id, user_id, course_id, chapter_id, progress, status, updated_at
         FROM lms_learning_records
         WHERE tenant_id = ? AND user_id = ? AND course_id = ?
         ORDER BY updated_at DESC`
      : `SELECT id, tenant_id, user_id, course_id, chapter_id, progress, status, updated_at
         FROM lms_learning_records
         WHERE tenant_id = ? AND user_id = ?
         ORDER BY updated_at DESC`;
    const params = courseId ? [tenantId, userId, courseId] : [tenantId, userId];
    const [rows] = await this.pool.query<RecordRow[]>(sql, params);
    return rows.map((row) => ({
      id: Number(row.id),
      tenantId: Number(row.tenant_id),
      userId: Number(row.user_id),
      courseId: Number(row.course_id),
      chapterId: Number(row.chapter_id),
      progress: Number(row.progress),
      status: row.status,
      updatedAt: toIsoString(row.updated_at),
    }));
  }

  public async createExam(
    input: CreateLmsExamInput,
  ): Promise<{ exam: LmsExam; questions: LmsExamQuestion[] }> {
    const [examResult] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO lms_exams (tenant_id, course_id, name, pass_score, duration)
       VALUES (?, ?, ?, ?, ?)`,
      [input.tenantId, input.courseId, input.name, input.passScore, input.duration ?? 1800],
    );
    const examId = Number(examResult.insertId);
    const questions: LmsExamQuestion[] = [];

    for (let i = 0; i < input.questions.length; i += 1) {
      const q = input.questions[i];
      if (!q) {
        continue;
      }
      const sort = q.sort ?? i + 1;
      const [qResult] = await this.pool.query<ResultSetHeader>(
        `INSERT INTO lms_exam_questions (exam_id, question_id, stem, correct_answer, score, sort)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [examId, q.questionId, q.stem, q.correctAnswer, q.score, sort],
      );
      questions.push({
        id: Number(qResult.insertId),
        examId,
        questionId: q.questionId,
        stem: q.stem,
        correctAnswer: q.correctAnswer,
        score: q.score,
        sort,
      });
    }

    return {
      exam: {
        id: examId,
        tenantId: input.tenantId,
        courseId: input.courseId,
        name: input.name,
        passScore: input.passScore,
        duration: input.duration ?? 1800,
      },
      questions,
    };
  }

  public async findExamById(tenantId: number, examId: number): Promise<LmsExam | null> {
    const [rows] = await this.pool.query<ExamRow[]>(
      `SELECT id, tenant_id, course_id, name, pass_score, duration
       FROM lms_exams
       WHERE id = ? AND tenant_id = ?
       LIMIT 1`,
      [examId, tenantId],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }
    return {
      id: Number(row.id),
      tenantId: Number(row.tenant_id),
      courseId: Number(row.course_id),
      name: row.name,
      passScore: Number(row.pass_score),
      duration: Number(row.duration),
    };
  }

  public async listExamQuestions(examId: number): Promise<LmsExamQuestion[]> {
    const [rows] = await this.pool.query<ExamQuestionRow[]>(
      `SELECT id, exam_id, question_id, stem, correct_answer, score, sort
       FROM lms_exam_questions
       WHERE exam_id = ?
       ORDER BY sort ASC, id ASC`,
      [examId],
    );
    return rows.map((row) => ({
      id: Number(row.id),
      examId: Number(row.exam_id),
      questionId: Number(row.question_id),
      stem: row.stem,
      correctAnswer: row.correct_answer,
      score: Number(row.score),
      sort: Number(row.sort),
    }));
  }

  public async createExamAttempt(input: {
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
  }): Promise<LmsExamAttempt> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO lms_exam_attempts (tenant_id, exam_id, user_id, score, status)
       VALUES (?, ?, ?, ?, ?)`,
      [input.tenantId, input.examId, input.userId, input.score, input.status],
    );
    const attemptId = Number(result.insertId);

    for (const ans of input.answers) {
      await this.pool.query(
        `INSERT INTO lms_exam_answers (attempt_id, question_id, answer, score, feedback)
         VALUES (?, ?, ?, ?, ?)`,
        [attemptId, ans.questionId, ans.answer, ans.score, ans.feedback],
      );
    }

    return {
      id: attemptId,
      tenantId: input.tenantId,
      examId: input.examId,
      userId: input.userId,
      score: input.score,
      status: input.status,
      createdAt: new Date().toISOString(),
    };
  }

  public async issueCertificate(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    certificateNo: string;
  }): Promise<LmsCertificate> {
    await this.pool.query(
      `INSERT IGNORE INTO lms_certificates (tenant_id, user_id, course_id, certificate_no)
       VALUES (?, ?, ?, ?)`,
      [input.tenantId, input.userId, input.courseId, input.certificateNo],
    );
    const [rows] = await this.pool.query<CertificateRow[]>(
      `SELECT id, tenant_id, user_id, course_id, certificate_no, issued_at
       FROM lms_certificates
       WHERE user_id = ? AND course_id = ?
       LIMIT 1`,
      [input.userId, input.courseId],
    );
    const row = rows[0];
    if (!row) {
      throw new Error('Failed to load issued certificate');
    }
    return {
      id: Number(row.id),
      tenantId: Number(row.tenant_id),
      userId: Number(row.user_id),
      courseId: Number(row.course_id),
      certificateNo: row.certificate_no,
      issuedAt: toIsoString(row.issued_at),
    };
  }

  public async findCertificateByNo(certificateNo: string): Promise<LmsCertificate | null> {
    const [rows] = await this.pool.query<CertificateRow[]>(
      `SELECT id, tenant_id, user_id, course_id, certificate_no, issued_at
       FROM lms_certificates
       WHERE certificate_no = ?
       LIMIT 1`,
      [certificateNo],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }
    return {
      id: Number(row.id),
      tenantId: Number(row.tenant_id),
      userId: Number(row.user_id),
      courseId: Number(row.course_id),
      certificateNo: row.certificate_no,
      issuedAt: toIsoString(row.issued_at),
    };
  }
}
