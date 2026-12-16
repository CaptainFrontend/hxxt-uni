import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type {
  AssessmentStage,
  AssignmentType,
  ConsentScope,
  EduAssessment,
  EduAssessmentAttempt,
  EduAssignment,
  EduAssignmentSubmission,
  EduBadge,
  EduConsentRecord,
  EduExerciseAttempt,
  EduGameConfig,
  EduGameRecord,
  EduMaterial,
  EduPortfolioSection,
  EduPortfolioVersion,
  EduQuestion,
  EduQuestionBank,
  InteractiveQuestionType,
  MaterialFileType,
  PortfolioSectionKey,
} from './edu-engines.types.js';

function parseJson<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return raw as T;
}

function toIso(v: Date | string | null | undefined): string {
  if (!v) return '';
  return v instanceof Date ? v.toISOString() : String(v);
}

function toIsoOrNull(v: Date | string | null | undefined): string | null {
  if (!v) return null;
  return v instanceof Date ? v.toISOString() : String(v);
}

export class MysqlEduEnginesRepository {
  constructor(private readonly pool: Pool) {}

  // ==================== TASK-306: Question Bank & Exercises ====================

  public async createQuestionBank(input: {
    tenantId: number;
    courseId: number;
    name: string;
    description?: string;
  }): Promise<EduQuestionBank> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_question_banks (tenant_id, course_id, name, description) VALUES (?, ?, ?, ?)`,
      [input.tenantId, input.courseId, input.name, input.description ?? ''],
    );
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_question_banks WHERE id = ? LIMIT 1`,
      [res.insertId],
    );
    const r = rows[0]!;
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseId: Number(r.course_id),
      name: String(r.name),
      description: String(r.description ?? ''),
      createdAt: toIso(r.created_at),
    };
  }

  public async listQuestionBanks(tenantId: number, courseId?: number): Promise<EduQuestionBank[]> {
    const params: unknown[] = [tenantId];
    let sql = `SELECT * FROM edu_question_banks WHERE tenant_id = ?`;
    if (courseId) {
      sql += ` AND course_id = ?`;
      params.push(courseId);
    }
    sql += ` ORDER BY id DESC`;
    const [rows] = await this.pool.query<RowDataPacket[]>(sql, params);
    return rows.map((r) => ({
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseId: Number(r.course_id),
      name: String(r.name),
      description: String(r.description ?? ''),
      createdAt: toIso(r.created_at),
    }));
  }

  public async createQuestion(input: {
    tenantId: number;
    bankId: number;
    questionType: InteractiveQuestionType;
    stem: string;
    options: Record<string, unknown>;
    answer: Record<string, unknown>;
    explanation?: string;
    dimensionCode?: string;
    difficulty?: string;
    score?: number;
  }): Promise<EduQuestion> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_questions (
        tenant_id, bank_id, question_type, stem, options_json, answer_json,
        explanation, dimension_code, difficulty, score
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.bankId,
        input.questionType,
        input.stem,
        JSON.stringify(input.options ?? {}),
        JSON.stringify(input.answer ?? {}),
        input.explanation ?? '',
        input.dimensionCode ?? 'logic',
        input.difficulty ?? 'standard',
        input.score ?? 10,
      ],
    );
    const q = await this.findQuestionById(input.tenantId, res.insertId);
    if (!q) throw new Error('Failed to load created question');
    return q;
  }

  public async findQuestionById(tenantId: number, questionId: number): Promise<EduQuestion | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_questions WHERE id = ? AND tenant_id = ? LIMIT 1`,
      [questionId, tenantId],
    );
    const r = rows[0];
    if (!r) return null;
    return this.mapQuestion(r);
  }

  public async listQuestionsByIds(tenantId: number, ids: number[]): Promise<EduQuestion[]> {
    if (ids.length === 0) return [];
    const placeholders = ids.map(() => '?').join(',');
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_questions WHERE tenant_id = ? AND id IN (${placeholders})`,
      [tenantId, ...ids],
    );
    return rows.map((r) => this.mapQuestion(r));
  }

  public async listQuestionsByBank(tenantId: number, bankId: number): Promise<EduQuestion[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_questions WHERE tenant_id = ? AND bank_id = ? ORDER BY id ASC`,
      [tenantId, bankId],
    );
    return rows.map((r) => this.mapQuestion(r));
  }

  private mapQuestion(r: RowDataPacket): EduQuestion {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      bankId: Number(r.bank_id),
      questionType: r.question_type as InteractiveQuestionType,
      stem: String(r.stem),
      options: parseJson<Record<string, unknown>>(r.options_json, {}),
      answer: parseJson<Record<string, unknown>>(r.answer_json, {}),
      explanation: String(r.explanation ?? ''),
      dimensionCode: String(r.dimension_code ?? 'logic'),
      difficulty: String(r.difficulty ?? 'standard'),
      score: Number(r.score ?? 10),
    };
  }

  public async recordExerciseAttempt(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    activityId: number;
    questionId: number;
    questionType: InteractiveQuestionType;
    userAnswer: unknown;
    isCorrect: boolean;
    score: number;
    maxScore: number;
    feedback: string;
  }): Promise<EduExerciseAttempt> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_exercise_attempts (
        tenant_id, user_id, course_id, activity_id, question_id, question_type,
        user_answer_json, is_correct, score, max_score, feedback
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.userId,
        input.courseId,
        input.activityId,
        input.questionId,
        input.questionType,
        JSON.stringify(input.userAnswer ?? null),
        input.isCorrect ? 1 : 0,
        input.score,
        input.maxScore,
        input.feedback,
      ],
    );
    return {
      id: res.insertId,
      ...input,
      createdAt: new Date().toISOString(),
    };
  }

  public async listWrongQuestions(
    tenantId: number,
    userId: number,
    courseId?: number,
  ): Promise<EduExerciseAttempt[]> {
    const params: unknown[] = [tenantId, userId];
    let sql = `SELECT * FROM edu_exercise_attempts WHERE tenant_id = ? AND user_id = ? AND is_correct = 0`;
    if (courseId) {
      sql += ` AND course_id = ?`;
      params.push(courseId);
    }
    sql += ` ORDER BY id DESC LIMIT 100`;
    const [rows] = await this.pool.query<RowDataPacket[]>(sql, params);
    return rows.map((r) => ({
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      userId: Number(r.user_id),
      courseId: Number(r.course_id),
      activityId: Number(r.activity_id),
      questionId: Number(r.question_id),
      questionType: r.question_type as InteractiveQuestionType,
      userAnswer: parseJson(r.user_answer_json, null),
      isCorrect: Number(r.is_correct) === 1,
      score: Number(r.score),
      maxScore: Number(r.max_score),
      feedback: String(r.feedback ?? ''),
      createdAt: toIso(r.created_at),
    }));
  }

  // ==================== TASK-307: Gamification ====================

  public async upsertGameConfig(input: {
    tenantId: number;
    courseId: number;
    gameCode: string;
    title: string;
    description?: string;
    levelNo: number;
    config: Record<string, unknown>;
    passScore: number;
    pointsReward: number;
    badgeCode?: string | null;
    hints?: string[];
  }): Promise<EduGameConfig> {
    await this.pool.query(
      `INSERT INTO edu_game_configs (
        tenant_id, course_id, game_code, title, description, level_no,
        config_json, pass_score, points_reward, badge_code, hints_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
      ON DUPLICATE KEY UPDATE
        title = VALUES(title),
        description = VALUES(description),
        config_json = VALUES(config_json),
        pass_score = VALUES(pass_score),
        points_reward = VALUES(points_reward),
        badge_code = VALUES(badge_code),
        hints_json = VALUES(hints_json)`,
      [
        input.tenantId,
        input.courseId,
        input.gameCode,
        input.title,
        input.description ?? '',
        input.levelNo,
        JSON.stringify(input.config ?? {}),
        input.passScore,
        input.pointsReward,
        input.badgeCode ?? null,
        JSON.stringify(input.hints ?? []),
      ],
    );
    const found = await this.findGameConfig(
      input.tenantId,
      input.courseId,
      input.gameCode,
      input.levelNo,
    );
    if (!found) throw new Error('Failed to load game config');
    return found;
  }

  public async findGameConfig(
    tenantId: number,
    courseId: number,
    gameCode: string,
    levelNo = 1,
  ): Promise<EduGameConfig | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_game_configs
       WHERE tenant_id = ? AND course_id = ? AND game_code = ? AND level_no = ? LIMIT 1`,
      [tenantId, courseId, gameCode, levelNo],
    );
    const r = rows[0];
    if (!r) return null;
    return this.mapGameConfig(r);
  }

  public async listGameConfigs(tenantId: number, courseId?: number): Promise<EduGameConfig[]> {
    const params: unknown[] = [tenantId];
    let sql = `SELECT * FROM edu_game_configs WHERE tenant_id = ?`;
    if (courseId !== undefined) {
      sql += ` AND course_id = ?`;
      params.push(courseId);
    }
    sql += ` ORDER BY level_no ASC, id ASC`;
    const [rows] = await this.pool.query<RowDataPacket[]>(sql, params);
    return rows.map((r) => this.mapGameConfig(r));
  }

  private mapGameConfig(r: RowDataPacket): EduGameConfig {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseId: Number(r.course_id),
      gameCode: String(r.game_code),
      title: String(r.title),
      description: String(r.description ?? ''),
      levelNo: Number(r.level_no),
      config: parseJson<Record<string, unknown>>(r.config_json, {}),
      passScore: Number(r.pass_score),
      pointsReward: Number(r.points_reward),
      badgeCode: r.badge_code ? String(r.badge_code) : null,
      hints: parseJson<string[]>(r.hints_json, []),
      status: String(r.status),
    };
  }

  public async recordGamePlay(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    activityId: number;
    gameCode: string;
    levelNo: number;
    score: number;
    maxScore: number;
    passed: boolean;
    pointsEarned: number;
    hintsUsed: number;
    spentSeconds: number;
    detail?: Record<string, unknown> | null;
  }): Promise<EduGameRecord> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_game_records (
        tenant_id, user_id, course_id, activity_id, game_code, level_no,
        score, max_score, passed, points_earned, hints_used, spent_seconds, detail_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.userId,
        input.courseId,
        input.activityId,
        input.gameCode,
        input.levelNo,
        input.score,
        input.maxScore,
        input.passed ? 1 : 0,
        input.pointsEarned,
        input.hintsUsed,
        input.spentSeconds,
        input.detail ? JSON.stringify(input.detail) : null,
      ],
    );
    return {
      id: res.insertId,
      ...input,
      detail: input.detail ?? null,
      createdAt: new Date().toISOString(),
    };
  }

  public async addPoints(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    sourceType: string;
    sourceId: string;
    points: number;
    note: string;
  }): Promise<void> {
    await this.pool.query(
      `INSERT INTO edu_user_points_ledger (
        tenant_id, user_id, course_id, source_type, source_id, points, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.userId,
        input.courseId,
        input.sourceType,
        input.sourceId,
        input.points,
        input.note,
      ],
    );
    if (input.courseId > 0 && input.points > 0) {
      await this.pool.query(
        `UPDATE edu_course_enrollments SET total_points = total_points + ?
         WHERE tenant_id = ? AND user_id = ? AND course_id = ?`,
        [input.points, input.tenantId, input.userId, input.courseId],
      );
    }
  }

  public async awardBadge(
    tenantId: number,
    userId: number,
    courseId: number,
    badgeCode: string,
  ): Promise<void> {
    await this.pool.query(
      `INSERT IGNORE INTO edu_badges (tenant_id, badge_code, name, description, icon, rule_json)
       VALUES (?, ?, ?, ?, '', '{}')`,
      [tenantId, badgeCode, badgeCode, '游戏化训练通关徽章'],
    );
    await this.pool.query(
      `INSERT IGNORE INTO edu_user_badges (tenant_id, user_id, course_id, badge_code)
       VALUES (?, ?, ?, ?)`,
      [tenantId, userId, courseId, badgeCode],
    );
  }

  public async getGamificationProfile(
    tenantId: number,
    userId: number,
    courseId?: number,
  ): Promise<{ totalPoints: number; badges: EduBadge[]; records: EduGameRecord[] }> {
    const params: unknown[] = [tenantId, userId];
    let courseClause = '';
    if (courseId) {
      courseClause = ' AND course_id = ?';
      params.push(courseId);
    }
    const [ptsRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COALESCE(SUM(points), 0) AS total FROM edu_user_points_ledger
       WHERE tenant_id = ? AND user_id = ?${courseClause}`,
      params,
    );
    const [badgeRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT ub.badge_code, ub.awarded_at, COALESCE(b.name, ub.badge_code) AS name,
              COALESCE(b.description, '') AS description, COALESCE(b.icon, '') AS icon
       FROM edu_user_badges ub
       LEFT JOIN edu_badges b ON b.tenant_id = ub.tenant_id AND b.badge_code = ub.badge_code
       WHERE ub.tenant_id = ? AND ub.user_id = ?${courseClause.replace('course_id', 'ub.course_id')}
       ORDER BY ub.awarded_at DESC`,
      params,
    );
    const [recRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_game_records
       WHERE tenant_id = ? AND user_id = ?${courseClause}
       ORDER BY id DESC LIMIT 50`,
      params,
    );

    return {
      totalPoints: Number(ptsRows[0]?.total ?? 0),
      badges: badgeRows.map((r) => ({
        badgeCode: String(r.badge_code),
        name: String(r.name),
        description: String(r.description),
        icon: String(r.icon),
        awardedAt: toIso(r.awarded_at),
      })),
      records: recRows.map((r) => ({
        id: Number(r.id),
        tenantId: Number(r.tenant_id),
        userId: Number(r.user_id),
        courseId: Number(r.course_id),
        activityId: Number(r.activity_id),
        gameCode: String(r.game_code),
        levelNo: Number(r.level_no),
        score: Number(r.score),
        maxScore: Number(r.max_score),
        passed: Number(r.passed) === 1,
        pointsEarned: Number(r.points_earned),
        hintsUsed: Number(r.hints_used),
        spentSeconds: Number(r.spent_seconds),
        detail: parseJson<Record<string, unknown> | null>(r.detail_json, null),
        createdAt: toIso(r.created_at),
      })),
    };
  }

  // ==================== TASK-308: Materials & Assignments ====================

  public async createMaterial(input: {
    tenantId: number;
    courseId: number;
    title: string;
    fileType: MaterialFileType;
    fileUrl: string;
    previewUrl?: string;
    allowDownload?: boolean;
    allowOnlineEdit?: boolean;
    portfolioSection?: string | null;
    contentTemplate?: Record<string, unknown> | null;
  }): Promise<EduMaterial> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_materials (
        tenant_id, course_id, title, file_type, file_url, preview_url,
        allow_download, allow_online_edit, portfolio_section, content_template_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.courseId,
        input.title,
        input.fileType,
        input.fileUrl,
        input.previewUrl ?? input.fileUrl,
        input.allowDownload === false ? 0 : 1,
        input.allowOnlineEdit ? 1 : 0,
        input.portfolioSection ?? null,
        input.contentTemplate ? JSON.stringify(input.contentTemplate) : null,
      ],
    );
    const mat = await this.findMaterialById(input.tenantId, res.insertId);
    if (!mat) throw new Error('Failed to load material');
    return mat;
  }

  public async findMaterialById(tenantId: number, materialId: number): Promise<EduMaterial | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_materials WHERE id = ? AND tenant_id = ? LIMIT 1`,
      [materialId, tenantId],
    );
    const r = rows[0];
    if (!r) return null;
    return this.mapMaterial(r);
  }

  public async listMaterials(tenantId: number, courseId?: number): Promise<EduMaterial[]> {
    const params: unknown[] = [tenantId];
    let sql = `SELECT * FROM edu_materials WHERE tenant_id = ?`;
    if (courseId) {
      sql += ` AND course_id = ?`;
      params.push(courseId);
    }
    sql += ` ORDER BY id ASC`;
    const [rows] = await this.pool.query<RowDataPacket[]>(sql, params);
    return rows.map((r) => this.mapMaterial(r));
  }

  private mapMaterial(r: RowDataPacket): EduMaterial {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseId: Number(r.course_id),
      title: String(r.title),
      fileType: r.file_type as MaterialFileType,
      fileUrl: String(r.file_url),
      previewUrl: String(r.preview_url ?? ''),
      allowDownload: Number(r.allow_download) === 1,
      allowOnlineEdit: Number(r.allow_online_edit) === 1,
      portfolioSection: r.portfolio_section ? String(r.portfolio_section) : null,
      contentTemplate: parseJson<Record<string, unknown> | null>(r.content_template_json, null),
      createdAt: toIso(r.created_at),
    };
  }

  public async logMaterialAccess(input: {
    tenantId: number;
    userId: number;
    materialId: number;
    action: 'PREVIEW' | 'DOWNLOAD' | 'SAVE_DRAFT';
    allowed: boolean;
  }): Promise<void> {
    await this.pool.query(
      `INSERT INTO edu_material_access_logs (tenant_id, user_id, material_id, action, allowed)
       VALUES (?, ?, ?, ?, ?)`,
      [input.tenantId, input.userId, input.materialId, input.action, input.allowed ? 1 : 0],
    );
  }

  public async createAssignment(input: {
    tenantId: number;
    courseId: number;
    activityId?: number;
    title: string;
    assignmentType: AssignmentType;
    prompt: string;
    rubric?: string[];
    portfolioSection?: PortfolioSectionKey | null;
    maxScore?: number;
    passScore?: number;
  }): Promise<EduAssignment> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_assignments (
        tenant_id, course_id, activity_id, title, assignment_type, prompt,
        rubric_json, portfolio_section, max_score, pass_score
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.courseId,
        input.activityId ?? 0,
        input.title,
        input.assignmentType,
        input.prompt,
        JSON.stringify(input.rubric ?? []),
        input.portfolioSection ?? null,
        input.maxScore ?? 100,
        input.passScore ?? 60,
      ],
    );
    const a = await this.findAssignmentById(input.tenantId, res.insertId);
    if (!a) throw new Error('Failed to load assignment');
    return a;
  }

  public async findAssignmentById(
    tenantId: number,
    assignmentId: number,
  ): Promise<EduAssignment | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_assignments WHERE id = ? AND tenant_id = ? LIMIT 1`,
      [assignmentId, tenantId],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseId: Number(r.course_id),
      activityId: Number(r.activity_id),
      title: String(r.title),
      assignmentType: r.assignment_type as AssignmentType,
      prompt: String(r.prompt),
      rubric: parseJson<string[]>(r.rubric_json, []),
      portfolioSection: r.portfolio_section
        ? (String(r.portfolio_section) as PortfolioSectionKey)
        : null,
      maxScore: Number(r.max_score),
      passScore: Number(r.pass_score),
    };
  }

  public async createSubmission(input: {
    tenantId: number;
    assignmentId: number;
    courseId: number;
    activityId: number;
    userId: number;
    submissionType: AssignmentType;
    textContent?: string;
    fileUrl?: string;
    voiceUrl?: string;
    voiceTranscript?: string;
  }): Promise<EduAssignmentSubmission> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_assignment_submissions (
        tenant_id, assignment_id, course_id, activity_id, user_id, submission_type,
        text_content, file_url, voice_url, voice_transcript, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED')`,
      [
        input.tenantId,
        input.assignmentId,
        input.courseId,
        input.activityId,
        input.userId,
        input.submissionType,
        input.textContent ?? '',
        input.fileUrl ?? '',
        input.voiceUrl ?? '',
        input.voiceTranscript ?? '',
      ],
    );
    const sub = await this.findSubmissionById(input.tenantId, res.insertId);
    if (!sub) throw new Error('Failed to load submission');
    return sub;
  }

  public async findSubmissionById(
    tenantId: number,
    submissionId: number,
  ): Promise<EduAssignmentSubmission | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_assignment_submissions WHERE id = ? AND tenant_id = ? LIMIT 1`,
      [submissionId, tenantId],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      assignmentId: Number(r.assignment_id),
      courseId: Number(r.course_id),
      activityId: Number(r.activity_id),
      userId: Number(r.user_id),
      submissionType: r.submission_type as AssignmentType,
      textContent: String(r.text_content ?? ''),
      fileUrl: String(r.file_url ?? ''),
      voiceUrl: String(r.voice_url ?? ''),
      voiceTranscript: String(r.voice_transcript ?? ''),
      status: r.status as 'SUBMITTED' | 'GRADED',
      score: r.score !== null && r.score !== undefined ? Number(r.score) : null,
      feedback: String(r.feedback ?? ''),
      gradedBy: r.graded_by ? Number(r.graded_by) : null,
      gradedAt: toIsoOrNull(r.graded_at),
      createdAt: toIso(r.created_at),
    };
  }

  public async gradeSubmission(input: {
    tenantId: number;
    submissionId: number;
    score: number;
    feedback: string;
    gradedBy: number;
  }): Promise<EduAssignmentSubmission | null> {
    await this.pool.query(
      `UPDATE edu_assignment_submissions
       SET status = 'GRADED', score = ?, feedback = ?, graded_by = ?, graded_at = NOW()
       WHERE id = ? AND tenant_id = ?`,
      [input.score, input.feedback, input.gradedBy, input.submissionId, input.tenantId],
    );
    return this.findSubmissionById(input.tenantId, input.submissionId);
  }

  // ==================== TASK-309: Assessments ====================

  public async createAssessment(input: {
    tenantId: number;
    courseId: number;
    stage: AssessmentStage;
    title: string;
    description?: string;
    questionIds: number[];
    scoringRule?: Record<string, unknown>;
    passScore?: number;
    timeLimitSeconds?: number;
  }): Promise<EduAssessment> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_assessments (
        tenant_id, course_id, stage, title, description, question_ids_json,
        scoring_rule_json, pass_score, time_limit_seconds
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.courseId,
        input.stage,
        input.title,
        input.description ?? '',
        JSON.stringify(input.questionIds),
        JSON.stringify(input.scoringRule ?? { useSevenDimensions: true }),
        input.passScore ?? 60,
        input.timeLimitSeconds ?? 1800,
      ],
    );
    const a = await this.findAssessmentById(input.tenantId, res.insertId);
    if (!a) throw new Error('Failed to load assessment');
    return a;
  }

  public async findAssessmentById(
    tenantId: number,
    assessmentId: number,
  ): Promise<EduAssessment | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_assessments WHERE id = ? AND tenant_id = ? LIMIT 1`,
      [assessmentId, tenantId],
    );
    const r = rows[0];
    if (!r) return null;
    return this.mapAssessment(r);
  }

  public async listAssessments(tenantId: number, courseId?: number): Promise<EduAssessment[]> {
    const params: unknown[] = [tenantId];
    let sql = `SELECT * FROM edu_assessments WHERE tenant_id = ?`;
    if (courseId) {
      sql += ` AND course_id = ?`;
      params.push(courseId);
    }
    sql += ` ORDER BY id ASC`;
    const [rows] = await this.pool.query<RowDataPacket[]>(sql, params);
    return rows.map((r) => this.mapAssessment(r));
  }

  private mapAssessment(r: RowDataPacket): EduAssessment {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseId: Number(r.course_id),
      stage: r.stage as AssessmentStage,
      title: String(r.title),
      description: String(r.description ?? ''),
      questionIds: parseJson<number[]>(r.question_ids_json, []),
      scoringRule: parseJson<Record<string, unknown>>(r.scoring_rule_json, {}),
      passScore: Number(r.pass_score),
      timeLimitSeconds: Number(r.time_limit_seconds),
    };
  }

  public async recordAssessmentAttempt(input: {
    tenantId: number;
    assessmentId: number;
    courseId: number;
    userId: number;
    stage: AssessmentStage;
    answers: Array<{ questionId: number; answer: unknown }>;
    totalScore: number;
    maxScore: number;
    passed: boolean;
    dimensionScores: Record<string, { score: number; maxScore: number }>;
    report: Record<string, unknown>;
  }): Promise<EduAssessmentAttempt> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_assessment_attempts (
        tenant_id, assessment_id, course_id, user_id, stage, answers_json,
        total_score, max_score, passed, dimension_scores_json, report_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.assessmentId,
        input.courseId,
        input.userId,
        input.stage,
        JSON.stringify(input.answers),
        input.totalScore,
        input.maxScore,
        input.passed ? 1 : 0,
        JSON.stringify(input.dimensionScores),
        JSON.stringify(input.report),
      ],
    );
    return { id: res.insertId, ...input, createdAt: new Date().toISOString() };
  }

  public async listAssessmentAttempts(
    tenantId: number,
    userId: number,
    courseId?: number,
  ): Promise<EduAssessmentAttempt[]> {
    const params: unknown[] = [tenantId, userId];
    let sql = `SELECT * FROM edu_assessment_attempts WHERE tenant_id = ? AND user_id = ?`;
    if (courseId) {
      sql += ` AND course_id = ?`;
      params.push(courseId);
    }
    sql += ` ORDER BY id DESC`;
    const [rows] = await this.pool.query<RowDataPacket[]>(sql, params);
    return rows.map((r) => ({
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      assessmentId: Number(r.assessment_id),
      courseId: Number(r.course_id),
      userId: Number(r.user_id),
      stage: r.stage as AssessmentStage,
      answers: parseJson(r.answers_json, []),
      totalScore: Number(r.total_score),
      maxScore: Number(r.max_score),
      passed: Number(r.passed) === 1,
      dimensionScores: parseJson(r.dimension_scores_json, {}),
      report: parseJson(r.report_json, {}),
      createdAt: toIso(r.created_at),
    }));
  }

  // ==================== TASK-310: Learning Portfolio & Consents ====================

  public async upsertPortfolioSection(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    sectionKey: PortfolioSectionKey;
    title: string;
    content: Record<string, unknown>;
    sourceActivityId?: number | null;
    changeNote?: string;
    aiAuthorized?: boolean;
  }): Promise<EduPortfolioSection> {
    const existing = await this.findPortfolioSection(
      input.tenantId,
      input.userId,
      input.courseId,
      input.sectionKey,
    );
    if (!existing) {
      const [res] = await this.pool.query<ResultSetHeader>(
        `INSERT INTO edu_learning_portfolios (
          tenant_id, user_id, course_id, section_key, title, content_json,
          source_activity_id, current_version, ai_authorized, authorized_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          input.tenantId,
          input.userId,
          input.courseId,
          input.sectionKey,
          input.title,
          JSON.stringify(input.content),
          input.sourceActivityId ?? null,
          input.aiAuthorized ? 1 : 0,
          input.aiAuthorized ? new Date() : null,
        ],
      );
      await this.pool.query(
        `INSERT INTO edu_portfolio_versions (
          tenant_id, portfolio_id, version_no, content_json, source_activity_id, change_note
        ) VALUES (?, ?, 1, ?, ?, ?)`,
        [
          input.tenantId,
          res.insertId,
          JSON.stringify(input.content),
          input.sourceActivityId ?? null,
          input.changeNote ?? '初始创建',
        ],
      );
    } else {
      const nextVer = existing.currentVersion + 1;
      await this.pool.query(
        `UPDATE edu_learning_portfolios
         SET title = ?, content_json = ?, source_activity_id = COALESCE(?, source_activity_id),
             current_version = ?
         WHERE id = ? AND tenant_id = ?`,
        [
          input.title,
          JSON.stringify(input.content),
          input.sourceActivityId ?? null,
          nextVer,
          existing.id,
          input.tenantId,
        ],
      );
      await this.pool.query(
        `INSERT INTO edu_portfolio_versions (
          tenant_id, portfolio_id, version_no, content_json, source_activity_id, change_note
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          input.tenantId,
          existing.id,
          nextVer,
          JSON.stringify(input.content),
          input.sourceActivityId ?? null,
          input.changeNote ?? `更新至 v${nextVer}`,
        ],
      );
    }

    const updated = await this.findPortfolioSection(
      input.tenantId,
      input.userId,
      input.courseId,
      input.sectionKey,
    );
    if (!updated) throw new Error('Failed to load portfolio section');
    return updated;
  }

  public async findPortfolioSection(
    tenantId: number,
    userId: number,
    courseId: number,
    sectionKey: PortfolioSectionKey,
  ): Promise<EduPortfolioSection | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_learning_portfolios
       WHERE tenant_id = ? AND user_id = ? AND course_id = ? AND section_key = ? LIMIT 1`,
      [tenantId, userId, courseId, sectionKey],
    );
    const r = rows[0];
    if (!r) return null;
    return this.mapPortfolio(r);
  }

  public async listPortfolioSections(
    tenantId: number,
    userId: number,
    courseId: number,
    onlyAuthorized = false,
  ): Promise<EduPortfolioSection[]> {
    const sql = onlyAuthorized
      ? `SELECT * FROM edu_learning_portfolios WHERE tenant_id = ? AND user_id = ? AND course_id = ? AND ai_authorized = 1 ORDER BY id ASC`
      : `SELECT * FROM edu_learning_portfolios WHERE tenant_id = ? AND user_id = ? AND course_id = ? ORDER BY id ASC`;
    const [rows] = await this.pool.query<RowDataPacket[]>(sql, [tenantId, userId, courseId]);
    return rows.map((r) => this.mapPortfolio(r));
  }

  private mapPortfolio(r: RowDataPacket): EduPortfolioSection {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      userId: Number(r.user_id),
      courseId: Number(r.course_id),
      sectionKey: r.section_key as PortfolioSectionKey,
      title: String(r.title),
      content: parseJson<Record<string, unknown>>(r.content_json, {}),
      sourceActivityId: r.source_activity_id ? Number(r.source_activity_id) : null,
      currentVersion: Number(r.current_version),
      aiAuthorized: Number(r.ai_authorized) === 1,
      authorizedAt: toIsoOrNull(r.authorized_at),
      updatedAt: toIso(r.updated_at),
    };
  }

  public async setPortfolioAuthorization(
    tenantId: number,
    userId: number,
    courseId: number,
    sectionKey: PortfolioSectionKey,
    authorized: boolean,
  ): Promise<EduPortfolioSection | null> {
    await this.pool.query(
      `UPDATE edu_learning_portfolios
       SET ai_authorized = ?, authorized_at = ?
       WHERE tenant_id = ? AND user_id = ? AND course_id = ? AND section_key = ?`,
      [authorized ? 1 : 0, authorized ? new Date() : null, tenantId, userId, courseId, sectionKey],
    );
    return this.findPortfolioSection(tenantId, userId, courseId, sectionKey);
  }

  public async listPortfolioVersions(
    tenantId: number,
    portfolioId: number,
  ): Promise<EduPortfolioVersion[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_portfolio_versions WHERE tenant_id = ? AND portfolio_id = ? ORDER BY version_no DESC`,
      [tenantId, portfolioId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      portfolioId: Number(r.portfolio_id),
      versionNo: Number(r.version_no),
      content: parseJson<Record<string, unknown>>(r.content_json, {}),
      sourceActivityId: r.source_activity_id ? Number(r.source_activity_id) : null,
      changeNote: String(r.change_note ?? ''),
      createdAt: toIso(r.created_at),
    }));
  }

  public async upsertConsent(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    scope: ConsentScope;
    granted: boolean;
    note?: string;
  }): Promise<EduConsentRecord> {
    await this.pool.query(
      `INSERT INTO edu_portfolio_consents (tenant_id, user_id, course_id, scope, granted, note)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE granted = VALUES(granted), note = VALUES(note), updated_at = CURRENT_TIMESTAMP`,
      [
        input.tenantId,
        input.userId,
        input.courseId,
        input.scope,
        input.granted ? 1 : 0,
        input.note ?? '',
      ],
    );
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_portfolio_consents WHERE tenant_id = ? AND user_id = ? AND course_id = ? AND scope = ? LIMIT 1`,
      [input.tenantId, input.userId, input.courseId, input.scope],
    );
    const r = rows[0]!;
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      userId: Number(r.user_id),
      courseId: Number(r.course_id),
      scope: r.scope as ConsentScope,
      granted: Number(r.granted) === 1,
      note: String(r.note ?? ''),
      updatedAt: toIso(r.updated_at),
    };
  }

  public async listConsents(
    tenantId: number,
    userId: number,
    courseId: number,
  ): Promise<EduConsentRecord[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_portfolio_consents WHERE tenant_id = ? AND user_id = ? AND course_id = ?`,
      [tenantId, userId, courseId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      userId: Number(r.user_id),
      courseId: Number(r.course_id),
      scope: r.scope as ConsentScope,
      granted: Number(r.granted) === 1,
      note: String(r.note ?? ''),
      updatedAt: toIso(r.updated_at),
    }));
  }
}
