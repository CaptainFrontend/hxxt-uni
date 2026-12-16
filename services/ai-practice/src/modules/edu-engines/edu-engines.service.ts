import { AppError, ErrorCode } from '../../common/errors.js';
import type {
  AssessmentStage,
  AssignmentType,
  ConsentScope,
  EduAssessment,
  EduAssessmentAttempt,
  EduAssignment,
  EduAssignmentSubmission,
  EduConsentRecord,
  EduExerciseAttempt,
  EduGameConfig,
  EduGameRecord,
  EduMaterial,
  EduPortfolioSection,
  EduPortfolioVersion,
  EduQuestion,
  InteractiveQuestionType,
  MaterialFileType,
  PortfolioSectionKey,
} from './edu-engines.types.js';
import { evaluateGamePlay, gradeInteractiveQuestion } from './exercise-grader.js';
import type { MysqlEduEnginesRepository } from './mysql-edu-engines.repository.js';

export class EduEnginesService {
  constructor(private readonly repo: MysqlEduEnginesRepository) {}

  // ==================== TASK-306: Interactive Exercises ====================

  public createQuestionBank(input: {
    tenantId: number;
    courseId: number;
    name: string;
    description?: string;
  }) {
    return this.repo.createQuestionBank(input);
  }

  public listQuestionBanks(tenantId: number, courseId?: number) {
    return this.repo.listQuestionBanks(tenantId, courseId);
  }

  public createQuestion(input: {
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
    return this.repo.createQuestion(input);
  }

  public listQuestionsByBank(tenantId: number, bankId: number): Promise<EduQuestion[]> {
    return this.repo.listQuestionsByBank(tenantId, bankId);
  }

  public async getQuestion(tenantId: number, questionId: number): Promise<EduQuestion> {
    const q = await this.repo.findQuestionById(tenantId, questionId);
    if (!q) throw new AppError('题目不存在', ErrorCode.NOT_FOUND, 404);
    return q;
  }

  public async getAssignment(tenantId: number, assignmentId: number): Promise<EduAssignment> {
    const a = await this.repo.findAssignmentById(tenantId, assignmentId);
    if (!a) throw new AppError('作业不存在', ErrorCode.NOT_FOUND, 404);
    return a;
  }

  public async getAssessmentDetail(
    tenantId: number,
    assessmentId: number,
  ): Promise<{ assessment: EduAssessment; questions: EduQuestion[] }> {
    const assessment = await this.repo.findAssessmentById(tenantId, assessmentId);
    if (!assessment) throw new AppError('测评试卷不存在', ErrorCode.NOT_FOUND, 404);
    const questions = await this.repo.listQuestionsByIds(tenantId, assessment.questionIds);
    return { assessment, questions };
  }

  public async submitExercise(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    activityId: number;
    questionId: number;
    userAnswer: unknown;
  }): Promise<{ attempt: EduExerciseAttempt; explanation: string }> {
    const question = await this.repo.findQuestionById(input.tenantId, input.questionId);
    if (!question) {
      throw new AppError('题目不存在', ErrorCode.NOT_FOUND, 404);
    }

    const graded = gradeInteractiveQuestion(question, input.userAnswer);
    const attempt = await this.repo.recordExerciseAttempt({
      tenantId: input.tenantId,
      userId: input.userId,
      courseId: input.courseId,
      activityId: input.activityId,
      questionId: question.id,
      questionType: question.questionType,
      userAnswer: input.userAnswer,
      isCorrect: graded.isCorrect,
      score: graded.score,
      maxScore: graded.maxScore,
      feedback: graded.feedback,
    });

    if (graded.isCorrect) {
      await this.repo.addPoints({
        tenantId: input.tenantId,
        userId: input.userId,
        courseId: input.courseId,
        sourceType: 'exercise',
        sourceId: String(attempt.id),
        points: 10,
        note: `互动练习答对（题目 #${question.id}）`,
      });
    }

    return { attempt, explanation: question.explanation };
  }

  public listWrongQuestions(tenantId: number, userId: number, courseId?: number) {
    return this.repo.listWrongQuestions(tenantId, userId, courseId);
  }

  // ==================== TASK-307: Gamification ====================

  public upsertGameConfig(input: {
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
    return this.repo.upsertGameConfig(input);
  }

  public listGameConfigs(tenantId: number, courseId?: number) {
    return this.repo.listGameConfigs(tenantId, courseId);
  }

  public async playGame(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    activityId: number;
    gameCode: string;
    levelNo?: number;
    payload: Record<string, unknown>;
    hintsUsed?: number;
    spentSeconds?: number;
  }): Promise<{
    record: EduGameRecord;
    badgeAwarded: string | null;
    feedback: string;
    hints: string[];
  }> {
    const levelNo = input.levelNo ?? 1;
    const game = await this.repo.findGameConfig(
      input.tenantId,
      input.courseId,
      input.gameCode,
      levelNo,
    );
    if (!game) {
      throw new AppError(
        `游戏关卡 ${input.gameCode} (L${levelNo}) 未配置`,
        ErrorCode.NOT_FOUND,
        404,
      );
    }

    const evalRes = evaluateGamePlay(
      game,
      input.payload,
      input.hintsUsed ?? 0,
      input.spentSeconds ?? 30,
    );

    const record = await this.repo.recordGamePlay({
      tenantId: input.tenantId,
      userId: input.userId,
      courseId: input.courseId,
      activityId: input.activityId,
      gameCode: game.gameCode,
      levelNo: game.levelNo,
      score: evalRes.score,
      maxScore: evalRes.maxScore,
      passed: evalRes.passed,
      pointsEarned: evalRes.pointsEarned,
      hintsUsed: input.hintsUsed ?? 0,
      spentSeconds: input.spentSeconds ?? 30,
      detail: { feedback: evalRes.feedback, payload: input.payload },
    });

    if (evalRes.pointsEarned > 0) {
      await this.repo.addPoints({
        tenantId: input.tenantId,
        userId: input.userId,
        courseId: input.courseId,
        sourceType: 'game',
        sourceId: String(record.id),
        points: evalRes.pointsEarned,
        note: `游戏闯关「${game.title}」获得积分`,
      });
    }

    if (evalRes.badgeAwarded) {
      await this.repo.awardBadge(
        input.tenantId,
        input.userId,
        input.courseId,
        evalRes.badgeAwarded,
      );
    }

    return {
      record,
      badgeAwarded: evalRes.badgeAwarded,
      feedback: evalRes.feedback,
      hints: game.hints,
    };
  }

  public getGamificationProfile(tenantId: number, userId: number, courseId?: number) {
    return this.repo.getGamificationProfile(tenantId, userId, courseId);
  }

  // ==================== TASK-308: Materials & Assignments ====================

  public createMaterial(input: {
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
    return this.repo.createMaterial(input);
  }

  public listMaterials(tenantId: number, courseId?: number) {
    return this.repo.listMaterials(tenantId, courseId);
  }

  public async accessMaterial(input: {
    tenantId: number;
    userId: number;
    materialId: number;
    action: 'PREVIEW' | 'DOWNLOAD' | 'SAVE_DRAFT';
  }): Promise<{ material: EduMaterial; url: string; allowed: boolean }> {
    const material = await this.repo.findMaterialById(input.tenantId, input.materialId);
    if (!material) {
      throw new AppError('学习素材不存在', ErrorCode.NOT_FOUND, 404);
    }

    if (input.action === 'DOWNLOAD' && !material.allowDownload) {
      await this.repo.logMaterialAccess({
        tenantId: input.tenantId,
        userId: input.userId,
        materialId: material.id,
        action: 'DOWNLOAD',
        allowed: false,
      });
      throw new AppError('该素材仅支持在线预览，未开放下载权限', ErrorCode.FORBIDDEN, 403);
    }

    await this.repo.logMaterialAccess({
      tenantId: input.tenantId,
      userId: input.userId,
      materialId: material.id,
      action: input.action,
      allowed: true,
    });

    return {
      material,
      url: input.action === 'PREVIEW' ? material.previewUrl || material.fileUrl : material.fileUrl,
      allowed: true,
    };
  }

  public createAssignment(input: {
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
    return this.repo.createAssignment(input);
  }

  public async submitAssignment(input: {
    tenantId: number;
    userId: number;
    assignmentId: number;
    submissionType: AssignmentType;
    textContent?: string;
    fileUrl?: string;
    voiceUrl?: string;
    voiceTranscript?: string;
    syncToPortfolio?: boolean;
  }): Promise<EduAssignmentSubmission> {
    const assignment = await this.repo.findAssignmentById(input.tenantId, input.assignmentId);
    if (!assignment) {
      throw new AppError('学习作业不存在', ErrorCode.NOT_FOUND, 404);
    }

    const sub = await this.repo.createSubmission({
      tenantId: input.tenantId,
      assignmentId: assignment.id,
      courseId: assignment.courseId,
      activityId: assignment.activityId,
      userId: input.userId,
      submissionType: input.submissionType,
      textContent: input.textContent,
      fileUrl: input.fileUrl,
      voiceUrl: input.voiceUrl,
      voiceTranscript: input.voiceTranscript,
    });

    await this.repo.addPoints({
      tenantId: input.tenantId,
      userId: input.userId,
      courseId: assignment.courseId,
      sourceType: 'assignment',
      sourceId: String(sub.id),
      points: 20,
      note: `提交作业「${assignment.title}」`,
    });

    // Optional auto-sync into Learning Portfolio (default aiAuthorized=false until user explicitly authorizes)
    if (input.syncToPortfolio !== false && assignment.portfolioSection) {
      await this.repo.upsertPortfolioSection({
        tenantId: input.tenantId,
        userId: input.userId,
        courseId: assignment.courseId,
        sectionKey: assignment.portfolioSection,
        title: assignment.title,
        content: {
          text: input.textContent || input.voiceTranscript || '',
          fileUrl: input.fileUrl || '',
          voiceUrl: input.voiceUrl || '',
          assignmentSubmissionId: sub.id,
        },
        sourceActivityId: assignment.activityId || null,
        changeNote: `来自作业提交 #${sub.id}`,
      });
    }

    return sub;
  }

  public async gradeAssignmentSubmission(input: {
    tenantId: number;
    submissionId: number;
    score: number;
    feedback: string;
    gradedBy: number;
  }): Promise<EduAssignmentSubmission> {
    const graded = await this.repo.gradeSubmission(input);
    if (!graded) {
      throw new AppError('作业提交记录不存在', ErrorCode.NOT_FOUND, 404);
    }
    return graded;
  }

  // ==================== TASK-309: Assessments ====================

  public createAssessment(input: {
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
    return this.repo.createAssessment(input);
  }

  public listAssessments(tenantId: number, courseId?: number) {
    return this.repo.listAssessments(tenantId, courseId);
  }

  public async submitAssessment(input: {
    tenantId: number;
    userId: number;
    assessmentId: number;
    answers: Array<{ questionId: number; answer: unknown }>;
  }): Promise<EduAssessmentAttempt> {
    const assessment = await this.repo.findAssessmentById(input.tenantId, input.assessmentId);
    if (!assessment) {
      throw new AppError('测评试卷不存在', ErrorCode.NOT_FOUND, 404);
    }

    const questions = await this.repo.listQuestionsByIds(input.tenantId, assessment.questionIds);
    const qMap = new Map(questions.map((q) => [q.id, q]));

    let totalScore = 0;
    let maxScore = 0;
    const dimensionScores: Record<string, { score: number; maxScore: number }> = {};
    const details: Array<{
      questionId: number;
      isCorrect: boolean;
      score: number;
      maxScore: number;
      feedback: string;
      dimensionCode: string;
    }> = [];

    for (const qId of assessment.questionIds) {
      const q = qMap.get(qId);
      if (!q) continue;
      const ans = input.answers.find((a) => a.questionId === qId)?.answer;
      const res = gradeInteractiveQuestion(q, ans);
      totalScore += res.score;
      maxScore += res.maxScore;

      const dim = dimensionScores[q.dimensionCode] ?? { score: 0, maxScore: 0 };
      dim.score += res.score;
      dim.maxScore += res.maxScore;
      dimensionScores[q.dimensionCode] = dim;

      details.push({
        questionId: q.id,
        isCorrect: res.isCorrect,
        score: res.score,
        maxScore: res.maxScore,
        feedback: res.feedback,
        dimensionCode: q.dimensionCode,
      });
    }

    const normalizedPercent = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
    const passed = normalizedPercent >= assessment.passScore;

    const weakDimensions = Object.entries(dimensionScores)
      .filter(([, d]) => d.maxScore > 0 && d.score / d.maxScore < 0.7)
      .map(([code]) => code);

    const report = {
      stage: assessment.stage,
      normalizedPercent,
      passed,
      weakDimensions,
      details,
      summary: passed
        ? `测评通过（${totalScore}/${maxScore}，折合 ${normalizedPercent} 分）`
        : `测评未达标（${totalScore}/${maxScore}，需重点强化：${weakDimensions.join('、') || '综合表达'}）`,
    };

    const attempt = await this.repo.recordAssessmentAttempt({
      tenantId: input.tenantId,
      assessmentId: assessment.id,
      courseId: assessment.courseId,
      userId: input.userId,
      stage: assessment.stage,
      answers: input.answers,
      totalScore,
      maxScore,
      passed,
      dimensionScores,
      report,
    });

    await this.repo.addPoints({
      tenantId: input.tenantId,
      userId: input.userId,
      courseId: assessment.courseId,
      sourceType: 'assessment',
      sourceId: String(attempt.id),
      points: passed ? 50 : 15,
      note: `完成测评「${assessment.title}」`,
    });

    return attempt;
  }

  public listAssessmentAttempts(tenantId: number, userId: number, courseId?: number) {
    return this.repo.listAssessmentAttempts(tenantId, userId, courseId);
  }

  // ==================== TASK-310: Learning Portfolio ====================

  public upsertPortfolioSection(input: {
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
    return this.repo.upsertPortfolioSection(input);
  }

  public listPortfolioSections(
    tenantId: number,
    userId: number,
    courseId: number,
    onlyAuthorized = false,
  ): Promise<EduPortfolioSection[]> {
    return this.repo.listPortfolioSections(tenantId, userId, courseId, onlyAuthorized);
  }

  public async setPortfolioAuthorization(
    tenantId: number,
    userId: number,
    courseId: number,
    sectionKey: PortfolioSectionKey,
    authorized: boolean,
  ): Promise<EduPortfolioSection> {
    const updated = await this.repo.setPortfolioAuthorization(
      tenantId,
      userId,
      courseId,
      sectionKey,
      authorized,
    );
    if (!updated) {
      throw new AppError('档案栏目不存在', ErrorCode.NOT_FOUND, 404);
    }
    return updated;
  }

  public async listPortfolioVersions(
    tenantId: number,
    userId: number,
    courseId: number,
    sectionKey: PortfolioSectionKey,
  ): Promise<EduPortfolioVersion[]> {
    const sec = await this.repo.findPortfolioSection(tenantId, userId, courseId, sectionKey);
    if (!sec) return [];
    return this.repo.listPortfolioVersions(tenantId, sec.id);
  }

  public upsertConsent(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    scope: ConsentScope;
    granted: boolean;
    note?: string;
  }): Promise<EduConsentRecord> {
    return this.repo.upsertConsent(input);
  }

  public listConsents(tenantId: number, userId: number, courseId: number) {
    return this.repo.listConsents(tenantId, userId, courseId);
  }
}
