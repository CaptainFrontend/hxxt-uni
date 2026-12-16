import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { EduCourseService } from '../edu-course/edu-course.service.js';
import type { EduEnginesService } from '../edu-engines/edu-engines.service.js';
import type { VideoPracticeOrchestrator } from '../video-practice/video-practice.orchestrator.js';
import {
  buildBeforeAfterComparison,
  normalizeSevenDimensions,
  type DimensionScoreItem,
  type WeaknessRecommendation,
} from './seven-dimensions.js';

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

export interface EduAiRoleProfile {
  id: number;
  tenantId: number;
  roleCode: string;
  name: string;
  sceneCode: string;
  avatarId: string;
  voiceId: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  followUpStrategy: Record<string, unknown>;
  personaPrompt: string;
  versionNo: number;
  status: string;
}

export interface EduAbilitySnapshot {
  id: number;
  tenantId: number;
  userId: number;
  courseId: number;
  sourceType: string;
  sourceRef: string;
  totalScore: number;
  abilityLevel: string;
  dimensions: DimensionScoreItem[];
  evidence: Array<{ quote: string; dimension: string; comment: string }>;
  weaknesses: WeaknessRecommendation[];
  recommendations: string[];
  createdAt: string;
}

export class EduLinkageService {
  constructor(
    private readonly pool: Pool,
    private readonly eduCourseService: EduCourseService,
    private readonly eduEnginesService: EduEnginesService,
    private readonly videoPracticeOrchestrator?: VideoPracticeOrchestrator,
  ) {}

  // ==================== TASK-312: AI Role Profiles ====================

  public async listAiRoles(tenantId: number, sceneCode?: string): Promise<EduAiRoleProfile[]> {
    const params: unknown[] = [tenantId];
    let sql = `SELECT * FROM edu_ai_role_profiles WHERE tenant_id = ?`;
    if (sceneCode) {
      sql += ` AND scene_code = ?`;
      params.push(sceneCode);
    }
    sql += ` ORDER BY id ASC`;
    const [rows] = await this.pool.query<RowDataPacket[]>(sql, params);
    return rows.map((r) => this.mapRole(r));
  }

  public async findAiRole(tenantId: number, roleCode: string): Promise<EduAiRoleProfile | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_ai_role_profiles WHERE tenant_id = ? AND role_code = ? LIMIT 1`,
      [tenantId, roleCode],
    );
    return rows[0] ? this.mapRole(rows[0]) : null;
  }

  public async upsertAiRole(input: {
    tenantId: number;
    roleCode: string;
    name: string;
    sceneCode?: string;
    avatarId?: string;
    voiceId?: string;
    difficulty?: 'beginner' | 'intermediate' | 'advanced';
    followUpStrategy?: Record<string, unknown>;
    personaPrompt?: string;
    status?: 'ACTIVE' | 'DISABLED';
  }): Promise<EduAiRoleProfile> {
    await this.pool.query(
      `INSERT INTO edu_ai_role_profiles (
        tenant_id, role_code, name, scene_code, avatar_id, voice_id, difficulty,
        follow_up_strategy_json, persona_prompt, version_no, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        scene_code = VALUES(scene_code),
        avatar_id = VALUES(avatar_id),
        voice_id = VALUES(voice_id),
        difficulty = VALUES(difficulty),
        follow_up_strategy_json = VALUES(follow_up_strategy_json),
        persona_prompt = VALUES(persona_prompt),
        status = VALUES(status),
        version_no = version_no + 1`,
      [
        input.tenantId,
        input.roleCode,
        input.name,
        input.sceneCode ?? 'SC-REPORT-001',
        input.avatarId ?? 'avatar_leader_male_01',
        input.voiceId ?? 'longxiaochun',
        input.difficulty ?? 'intermediate',
        JSON.stringify(input.followUpStrategy ?? {}),
        input.personaPrompt ?? '',
        input.status ?? 'ACTIVE',
      ],
    );
    const updated = await this.findAiRole(input.tenantId, input.roleCode);
    if (!updated) throw new Error('Failed to load AI role profile');
    return updated;
  }

  private mapRole(r: RowDataPacket): EduAiRoleProfile {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      roleCode: String(r.role_code),
      name: String(r.name),
      sceneCode: String(r.scene_code),
      avatarId: String(r.avatar_id),
      voiceId: String(r.voice_id),
      difficulty: r.difficulty as EduAiRoleProfile['difficulty'],
      followUpStrategy: parseJson<Record<string, unknown>>(r.follow_up_strategy_json, {}),
      personaPrompt: String(r.persona_prompt ?? ''),
      versionNo: Number(r.version_no ?? 1),
      status: String(r.status),
    };
  }

  // ==================== TASK-311 & TASK-313: Launch & Complete Linked Practice ====================

  public async launchPracticeFromActivity(input: {
    tenantId: number;
    userId: number;
    displayName: string;
    courseId: number;
    activityId: number;
    mode?: 'text' | 'voice' | 'video';
    roleCode?: string;
    difficulty?: 'beginner' | 'intermediate' | 'advanced';
    recordingAuthorized?: boolean;
  }): Promise<{
    linkId: number;
    sessionId: string;
    practiceMode: string;
    roleProfile: EduAiRoleProfile | null;
    injectedPortfolioSections: Array<{ sectionKey: string; title: string; version: number }>;
    videoSession: unknown;
  }> {
    // 1. Load ONLY explicitly AI-authorized portfolio sections
    const authorizedSections = await this.eduEnginesService.listPortfolioSections(
      input.tenantId,
      input.userId,
      input.courseId,
      true,
    );

    const roleCode = input.roleCode ?? 'dept_head';
    const roleProfile = await this.findAiRole(input.tenantId, roleCode);
    const difficulty = input.difficulty ?? roleProfile?.difficulty ?? 'intermediate';
    const sceneCode = roleProfile?.sceneCode ?? 'SC-REPORT-001';
    const mode = input.mode ?? 'video';

    // 2. Record explicit recording consent if granted
    if (input.recordingAuthorized) {
      await this.eduEnginesService.upsertConsent({
        tenantId: input.tenantId,
        userId: input.userId,
        courseId: input.courseId,
        scope: mode === 'video' ? 'video_recording' : 'audio_recording',
        granted: true,
        note: `对练活动 #${input.activityId} 显式授权`,
      });
    }

    // 3. Create real VideoPracticeOrchestrator session when mode is video (reusing V2.0 engine)
    let sessionId = `edu_${mode}_${Date.now()}_${input.userId}`;
    let videoSession: unknown = null;
    if (mode === 'video' && this.videoPracticeOrchestrator) {
      const created = await this.videoPracticeOrchestrator.createSession({
        tenantId: input.tenantId,
        userId: input.userId,
        displayName: input.displayName,
        sceneCode,
        difficulty,
        avatarId: roleProfile?.avatarId,
        voiceId: roleProfile?.voiceId,
      });
      sessionId = created.context.sessionId;
      videoSession = created;
    }

    const injectedSummary = authorizedSections.map((s) => ({
      sectionKey: s.sectionKey,
      title: s.title,
      version: s.currentVersion,
      content: s.content,
    }));

    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_practice_links (
        tenant_id, user_id, course_id, activity_id, practice_mode, session_id,
        scene_code, role_code, difficulty, injected_portfolio_json, recording_authorized, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')`,
      [
        input.tenantId,
        input.userId,
        input.courseId,
        input.activityId,
        mode,
        sessionId,
        sceneCode,
        roleCode,
        difficulty,
        JSON.stringify(injectedSummary),
        input.recordingAuthorized ? 1 : 0,
      ],
    );

    return {
      linkId: res.insertId,
      sessionId,
      practiceMode: mode,
      roleProfile,
      injectedPortfolioSections: authorizedSections.map((s) => ({
        sectionKey: s.sectionKey,
        title: s.title,
        version: s.currentVersion,
      })),
      videoSession,
    };
  }

  public async completeLinkedPractice(input: {
    tenantId: number;
    userId: number;
    sessionId: string;
    practiceTurns?: number;
    dimensionScores?: Record<string, number>;
    evidence?: Array<{ quote: string; dimension: string; comment: string }>;
  }): Promise<{
    snapshot: EduAbilitySnapshot;
    activityCompleted: boolean;
    recommendations: WeaknessRecommendation[];
  }> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_practice_links WHERE session_id = ? AND tenant_id = ? AND user_id = ? LIMIT 1`,
      [input.sessionId, input.tenantId, input.userId],
    );
    const link = rows[0];
    if (!link) {
      throw new AppError('未找到对应的课程对练联动记录', ErrorCode.NOT_FOUND, 404);
    }

    let rawScores: Record<string, number> = input.dimensionScores ?? {};
    let evidence = input.evidence ?? [];

    // If video session & orchestrator present and no explicit override scores, finish orchestrator session
    if (
      String(link.practice_mode) === 'video' &&
      this.videoPracticeOrchestrator &&
      Object.keys(rawScores).length === 0
    ) {
      try {
        const finished = await this.videoPracticeOrchestrator.finishSession({
          tenantId: input.tenantId,
          userId: input.userId,
          sessionId: input.sessionId,
        });
        const report = finished.report as unknown as {
          dimensions?: Array<{ dimension: string; score: number }>;
          evidences?: Array<{ quote?: string; dimension?: string; comment?: string }>;
        };
        if (Array.isArray(report?.dimensions)) {
          rawScores = {};
          for (const d of report.dimensions) {
            rawScores[d.dimension] = d.score;
          }
        }
        if (Array.isArray(report?.evidences)) {
          evidence = report.evidences.map((e) => ({
            quote: String(e.quote ?? ''),
            dimension: String(e.dimension ?? '综合'),
            comment: String(e.comment ?? ''),
          }));
        }
      } catch {
        // Graceful fallback if session was already closed
      }
    }

    const normalized = normalizeSevenDimensions(rawScores);

    const snapshot = await this.recordAbilitySnapshot({
      tenantId: input.tenantId,
      userId: input.userId,
      courseId: Number(link.course_id),
      sourceType: String(link.practice_mode) === 'video' ? 'video_practice' : 'ai_practice',
      sourceRef: input.sessionId,
      rawDimensionScores: rawScores,
      evidence,
    });

    await this.pool.query(
      `UPDATE edu_practice_links
       SET status = 'COMPLETED', total_score = ?, report_json = ?
       WHERE id = ?`,
      [snapshot.totalScore, JSON.stringify(snapshot), Number(link.id)],
    );

    // Sync result back into course activity progress
    let activityCompleted = false;
    try {
      const progRes = await this.eduCourseService.recordActivityProgress({
        tenantId: input.tenantId,
        userId: input.userId,
        activityId: Number(link.activity_id),
        eventType: 'COMPLETE',
        evaluationInput: {
          submitted: true,
          practiceTurns: input.practiceTurns ?? 4,
          score: snapshot.totalScore,
          maxScore: 100,
          completedExplicitly: true,
        },
        state: { sessionId: input.sessionId, snapshotId: snapshot.id },
      });
      activityCompleted = progRes.evaluation.completed;
    } catch {
      activityCompleted = false;
    }

    // Write training results into Learning Portfolio
    await this.eduEnginesService.upsertPortfolioSection({
      tenantId: input.tenantId,
      userId: input.userId,
      courseId: Number(link.course_id),
      sectionKey: 'training_results',
      title: 'AI 对练训练结果汇总',
      content: {
        latestSessionId: input.sessionId,
        totalScore: snapshot.totalScore,
        abilityLevel: snapshot.abilityLevel,
        weaknesses: normalized.weaknesses,
      },
      sourceActivityId: Number(link.activity_id),
      changeNote: `AI 对练 ${input.sessionId} 自动回写`,
    });

    return {
      snapshot,
      activityCompleted,
      recommendations: normalized.weaknesses,
    };
  }

  public async deletePracticeMedia(
    tenantId: number,
    userId: number,
    sessionId: string,
  ): Promise<{ deleted: boolean; sessionId: string; deletedAt: string }> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `UPDATE edu_practice_links
       SET media_deleted_at = NOW(), recording_authorized = 0
       WHERE session_id = ? AND tenant_id = ? AND user_id = ?`,
      [sessionId, tenantId, userId],
    );
    if (res.affectedRows === 0) {
      throw new AppError('未找到该对练会话记录', ErrorCode.NOT_FOUND, 404);
    }
    return { deleted: true, sessionId, deletedAt: new Date().toISOString() };
  }

  // ==================== TASK-314: 7-Dimension Ability Snapshots & Growth Report ====================

  public async recordAbilitySnapshot(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    sourceType: string;
    sourceRef: string;
    rawDimensionScores: Record<string, number>;
    evidence?: Array<{ quote: string; dimension: string; comment: string }>;
  }): Promise<EduAbilitySnapshot> {
    const normalized = normalizeSevenDimensions(input.rawDimensionScores);
    const recommendations = normalized.weaknesses.map(
      (w) =>
        `优先强化「${w.dimensionName}」：建议复训 ${w.recommendedModule} 并挑战游戏关卡 ${w.recommendedGameCode}`,
    );

    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_ability_snapshots (
        tenant_id, user_id, course_id, source_type, source_ref, total_score,
        ability_level, dimensions_json, evidence_json, weaknesses_json, recommendations_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.userId,
        input.courseId,
        input.sourceType,
        input.sourceRef,
        normalized.totalScore,
        normalized.abilityLevel,
        JSON.stringify(normalized.dimensions),
        JSON.stringify(input.evidence ?? []),
        JSON.stringify(normalized.weaknesses),
        JSON.stringify(recommendations),
      ],
    );

    return {
      id: res.insertId,
      tenantId: input.tenantId,
      userId: input.userId,
      courseId: input.courseId,
      sourceType: input.sourceType,
      sourceRef: input.sourceRef,
      totalScore: normalized.totalScore,
      abilityLevel: normalized.abilityLevel,
      dimensions: normalized.dimensions,
      evidence: input.evidence ?? [],
      weaknesses: normalized.weaknesses,
      recommendations,
      createdAt: new Date().toISOString(),
    };
  }

  public async getGrowthReport(tenantId: number, userId: number, courseId: number) {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM edu_ability_snapshots
       WHERE tenant_id = ? AND user_id = ? AND course_id = ?
       ORDER BY id ASC`,
      [tenantId, userId, courseId],
    );
    const snapshots: EduAbilitySnapshot[] = rows.map((r) => ({
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      userId: Number(r.user_id),
      courseId: Number(r.course_id),
      sourceType: String(r.source_type),
      sourceRef: String(r.source_ref ?? ''),
      totalScore: Number(r.total_score),
      abilityLevel: String(r.ability_level),
      dimensions: parseJson<DimensionScoreItem[]>(r.dimensions_json, []),
      evidence: parseJson(r.evidence_json, []),
      weaknesses: parseJson<WeaknessRecommendation[]>(r.weaknesses_json, []),
      recommendations: parseJson<string[]>(r.recommendations_json, []),
      createdAt: toIso(r.created_at),
    }));

    const baseline =
      snapshots.find((s) => s.sourceType === 'entry_diagnostic') ?? snapshots[0] ?? null;
    const latest = snapshots[snapshots.length - 1] ?? null;

    const comparison = latest
      ? buildBeforeAfterComparison(
          baseline && baseline.id !== latest.id ? baseline.dimensions : null,
          latest.dimensions,
        )
      : [];

    const totalDelta =
      baseline && latest && baseline.id !== latest.id
        ? Number((latest.totalScore - baseline.totalScore).toFixed(1))
        : null;

    return {
      courseId,
      baseline,
      latest,
      totalDelta,
      comparison,
      weaknesses: latest?.weaknesses ?? [],
      recommendations: latest?.recommendations ?? [],
      evidence: latest?.evidence ?? [],
      historyCount: snapshots.length,
    };
  }
}
