import type mysql from 'mysql2/promise';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { DifficultyLevel } from '../scenario/scenario.types.js';
import type {
  AppendMessageInput,
  InteractionMode,
  MessageType,
  PracticeMessageRecord,
  PracticeSessionRepository,
  SessionContextRecord,
  SessionStatus,
  SpeakerType,
} from './session.repository.js';

interface SessionJoinRow extends RowDataPacket {
  id: number;
  session_no: string;
  user_id: number;
  course_id: number;
  scenario_id: number;
  role_id: number;
  interaction_mode: InteractionMode;
  status: SessionStatus;
  total_turns: number;
  prompt_version: number;
  context_summary: string | null;
  role_name: string;
  role_identity: string;
  role_personality: string | null;
  role_speaking_style: string | null;
  role_behavior_rules: unknown;
  role_knowledge_scope: unknown;
  role_forbidden_behaviors: unknown;
  role_version: number;
  scenario_name: string;
  scenario_description: string | null;
  scenario_background: string | null;
  scenario_learner_identity: string;
  scenario_objectives: unknown;
  scenario_difficulty: DifficultyLevel;
  scenario_max_turns: number;
  scenario_duration: number;
}

interface MessageRow extends RowDataPacket {
  id: number;
  message_no: string;
  session_id: number;
  user_id: number;
  speaker: SpeakerType;
  message_type: MessageType;
  content: string;
  audio_url: string | null;
  audio_duration: number;
  sequence: number;
  provider: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  trace_id: string;
  created_at: Date;
}

function parseJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item));
  }
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export class MysqlSessionRepository implements PracticeSessionRepository {
  constructor(private readonly pool: mysql.Pool) {}

  public async findSessionContext(
    sessionNo: string,
    userId: number,
  ): Promise<SessionContextRecord | null> {
    const [rows] = await this.pool.query<SessionJoinRow[]>(
      `SELECT s.id, s.session_no, s.user_id, s.course_id, s.scenario_id, s.role_id,
              s.interaction_mode, s.status, s.total_turns, s.prompt_version, s.context_summary,
              r.name AS role_name, r.identity AS role_identity, r.personality AS role_personality,
              r.speaking_style AS role_speaking_style, r.behavior_rules AS role_behavior_rules,
              r.knowledge_scope AS role_knowledge_scope, r.forbidden_behaviors AS role_forbidden_behaviors,
              r.version AS role_version,
              sc.name AS scenario_name, sc.description AS scenario_description,
              sc.background AS scenario_background, sc.learner_identity AS scenario_learner_identity,
              sc.objectives AS scenario_objectives, sc.difficulty AS scenario_difficulty,
              sc.max_turns AS scenario_max_turns, sc.duration AS scenario_duration
       FROM ai_practice_session s
       INNER JOIN ai_practice_role r ON r.id = s.role_id
       INNER JOIN ai_practice_scenario sc ON sc.id = s.scenario_id
       WHERE s.session_no = ? AND s.user_id = ?
       LIMIT 1`,
      [sessionNo, userId],
    );

    const row = rows[0];
    if (!row) return null;

    return {
      id: Number(row.id),
      sessionNo: row.session_no,
      userId: Number(row.user_id),
      courseId: Number(row.course_id),
      scenarioId: Number(row.scenario_id),
      roleId: Number(row.role_id),
      interactionMode: row.interaction_mode,
      status: row.status,
      totalTurns: Number(row.total_turns),
      promptVersion: Number(row.prompt_version),
      contextSummary: row.context_summary ?? '',
      role: {
        id: Number(row.role_id),
        name: row.role_name,
        identity: row.role_identity,
        personality: row.role_personality ?? '',
        speakingStyle: row.role_speaking_style ?? '',
        behaviorRules: parseJsonArray(row.role_behavior_rules),
        knowledgeScope: parseJsonArray(row.role_knowledge_scope),
        forbiddenBehaviors: parseJsonArray(row.role_forbidden_behaviors),
        version: Number(row.role_version),
      },
      scenario: {
        id: Number(row.scenario_id),
        courseId: Number(row.course_id),
        name: row.scenario_name,
        description: row.scenario_description ?? '',
        background: row.scenario_background ?? '',
        learnerIdentity: row.scenario_learner_identity,
        objectives: parseJsonArray(row.scenario_objectives),
        difficulty: row.scenario_difficulty,
        maxTurns: Number(row.scenario_max_turns),
        duration: Number(row.scenario_duration),
      },
    };
  }

  public async updateSessionStatus(sessionId: number, status: SessionStatus): Promise<void> {
    await this.pool.query(
      `UPDATE ai_practice_session SET status = ?, updated_at = NOW() WHERE id = ?`,
      [status, sessionId],
    );
  }

  public async listMessages(sessionId: number): Promise<PracticeMessageRecord[]> {
    const [rows] = await this.pool.query<MessageRow[]>(
      `SELECT id, message_no, session_id, user_id, speaker, message_type, content,
              audio_url, audio_duration, sequence, provider, model,
              input_tokens, output_tokens, trace_id, created_at
       FROM ai_practice_message
       WHERE session_id = ?
       ORDER BY sequence ASC`,
      [sessionId],
    );

    return rows.map((row) => ({
      id: Number(row.id),
      messageNo: row.message_no,
      sessionId: Number(row.session_id),
      userId: Number(row.user_id),
      speaker: row.speaker,
      messageType: row.message_type,
      content: row.content,
      audioUrl: row.audio_url,
      audioDuration: Number(row.audio_duration),
      sequence: Number(row.sequence),
      provider: row.provider,
      model: row.model,
      inputTokens: Number(row.input_tokens),
      outputTokens: Number(row.output_tokens),
      traceId: row.trace_id,
      createdAt: row.created_at,
    }));
  }

  public async getNextSequence(sessionId: number): Promise<number> {
    const [rows] = await this.pool.query<Array<RowDataPacket & { max_seq: number | null }>>(
      `SELECT MAX(sequence) AS max_seq FROM ai_practice_message WHERE session_id = ?`,
      [sessionId],
    );
    return Number(rows[0]?.max_seq ?? 0) + 1;
  }

  public async appendMessage(input: AppendMessageInput): Promise<PracticeMessageRecord> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO ai_practice_message (
         message_no, session_id, user_id, speaker, message_type, content,
         audio_url, audio_duration, sequence, provider, model,
         input_tokens, output_tokens, trace_id, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        input.messageNo,
        input.sessionId,
        input.userId,
        input.speaker,
        input.messageType,
        input.content,
        input.audioUrl ?? null,
        input.audioDuration ?? 0,
        input.sequence,
        input.provider ?? '',
        input.model ?? '',
        input.inputTokens ?? 0,
        input.outputTokens ?? 0,
        input.traceId ?? '',
      ],
    );

    return {
      id: Number(result.insertId),
      messageNo: input.messageNo,
      sessionId: input.sessionId,
      userId: input.userId,
      speaker: input.speaker,
      messageType: input.messageType,
      content: input.content,
      audioUrl: input.audioUrl ?? null,
      audioDuration: input.audioDuration ?? 0,
      sequence: input.sequence,
      provider: input.provider ?? '',
      model: input.model ?? '',
      inputTokens: input.inputTokens ?? 0,
      outputTokens: input.outputTokens ?? 0,
      traceId: input.traceId ?? '',
      createdAt: new Date(),
    };
  }

  public async updateTurnAndSummary(
    sessionId: number,
    totalTurns: number,
    contextSummary: string,
  ): Promise<void> {
    await this.pool.query(
      `UPDATE ai_practice_session
       SET total_turns = ?, context_summary = ?, updated_at = NOW()
       WHERE id = ?`,
      [totalTurns, contextSummary, sessionId],
    );
  }
}
