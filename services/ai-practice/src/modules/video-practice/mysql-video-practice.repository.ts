import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { SceneDifficulty, TranscriptMessageInput } from '../scenes/scene.types.js';

export interface PersistedVideoSession {
  dbSessionId: number;
  sessionNo: string;
  userId: number;
  sceneCode: string;
  difficulty: SceneDifficulty;
  trainingType: string;
  avatarId: string;
  voiceId: string;
  roomId: number;
  roomName: string;
  status: 'ACTIVE' | 'FINISHED';
  history: TranscriptMessageInput[];
}

export interface VideoPracticePersistence {
  saveNewSession(input: {
    sessionNo: string;
    userId: number;
    sceneCode: string;
    difficulty: SceneDifficulty;
    trainingType: string;
    avatarId: string;
    voiceId: string;
    roomId: number;
    roomName: string;
    openingMessageId: string;
    openingPrompt: string;
  }): Promise<number>;
  appendMessage(input: {
    sessionNo: string;
    userId: number;
    messageNo: string;
    speaker: 'user' | 'assistant';
    content: string;
    sequence: number;
  }): Promise<void>;
  markFinished(sessionNo: string, totalTurns: number): Promise<void>;
  loadSession(sessionNo: string, userId: number): Promise<PersistedVideoSession | null>;
}

interface SessionRow extends RowDataPacket {
  id: number;
  session_no: string;
  user_id: number;
  status: string;
  model_snapshot: string | Record<string, unknown> | null;
}

interface MessageRow extends RowDataPacket {
  message_no: string;
  speaker: 'user' | 'assistant';
  content: string;
}

export class MysqlVideoPracticeRepository implements VideoPracticePersistence {
  public constructor(private readonly pool: Pool) {}

  public async saveNewSession(input: {
    sessionNo: string;
    userId: number;
    sceneCode: string;
    difficulty: SceneDifficulty;
    trainingType: string;
    avatarId: string;
    voiceId: string;
    roomId: number;
    roomName: string;
    openingMessageId: string;
    openingPrompt: string;
  }): Promise<number> {
    const scenarioId =
      input.difficulty === 'beginner' ? 101 : input.difficulty === 'advanced' ? 103 : 102;
    const roleId = scenarioId;
    const snapshot = {
      scene_code: input.sceneCode,
      difficulty: input.difficulty,
      training_type: input.trainingType,
      avatar_id: input.avatarId,
      voice_id: input.voiceId,
      room_id: input.roomId,
      room_name: input.roomName,
    };

    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO ai_practice_session (
         session_no, user_id, course_id, scenario_id, role_id,
         interaction_mode, status, started_at, total_turns, prompt_version, model_snapshot
       ) VALUES (?, ?, 101, ?, ?, 'video', 'ACTIVE', NOW(), 0, 1, ?)`,
      [input.sessionNo, input.userId, scenarioId, roleId, JSON.stringify(snapshot)],
    );
    const dbSessionId = Number(res.insertId);

    await this.pool.query(
      `INSERT IGNORE INTO ai_practice_message (
         message_no, session_id, user_id, speaker, message_type, content, sequence, provider, model
       ) VALUES (?, ?, ?, 'assistant', 'text', ?, 1, 'video-orchestrator', 'scene-opening')`,
      [input.openingMessageId, dbSessionId, input.userId, input.openingPrompt],
    );

    return dbSessionId;
  }

  public async appendMessage(input: {
    sessionNo: string;
    userId: number;
    messageNo: string;
    speaker: 'user' | 'assistant';
    content: string;
    sequence: number;
  }): Promise<void> {
    const [rows] = await this.pool.query<Array<RowDataPacket & { id: number }>>(
      `SELECT id FROM ai_practice_session WHERE session_no = ? LIMIT 1`,
      [input.sessionNo],
    );
    const dbSessionId = rows[0]?.id;
    if (!dbSessionId) {
      return;
    }
    await this.pool.query(
      `INSERT IGNORE INTO ai_practice_message (
         message_no, session_id, user_id, speaker, message_type, content, sequence, provider, model
       ) VALUES (?, ?, ?, ?, 'text', ?, ?, 'video-orchestrator', 'qwen')`,
      [input.messageNo, dbSessionId, input.userId, input.speaker, input.content, input.sequence],
    );
    if (input.speaker === 'user') {
      await this.pool.query(
        `UPDATE ai_practice_session SET total_turns = total_turns + 1 WHERE id = ?`,
        [dbSessionId],
      );
    }
  }

  public async markFinished(sessionNo: string, totalTurns: number): Promise<void> {
    await this.pool.query(
      `UPDATE ai_practice_session
       SET status = 'COMPLETED', finished_at = NOW(), total_turns = GREATEST(total_turns, ?)
       WHERE session_no = ?`,
      [totalTurns, sessionNo],
    );
  }

  public async loadSession(
    sessionNo: string,
    userId: number,
  ): Promise<PersistedVideoSession | null> {
    const [rows] = await this.pool.query<SessionRow[]>(
      `SELECT id, session_no, user_id, status, model_snapshot
       FROM ai_practice_session
       WHERE session_no = ? AND user_id = ? AND interaction_mode = 'video'
       LIMIT 1`,
      [sessionNo, userId],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }
    const meta =
      typeof row.model_snapshot === 'string'
        ? (JSON.parse(row.model_snapshot) as Record<string, unknown>)
        : (row.model_snapshot ?? {});

    const [msgRows] = await this.pool.query<MessageRow[]>(
      `SELECT message_no, speaker, content
       FROM ai_practice_message
       WHERE session_id = ?
       ORDER BY sequence ASC, id ASC`,
      [row.id],
    );

    return {
      dbSessionId: Number(row.id),
      sessionNo: row.session_no,
      userId: Number(row.user_id),
      sceneCode: String(meta.scene_code ?? 'SC-REPORT-001'),
      difficulty: (meta.difficulty as SceneDifficulty) ?? 'intermediate',
      trainingType: String(meta.training_type ?? '季度述职'),
      avatarId: String(meta.avatar_id ?? 'avatar_dept_head'),
      voiceId: String(meta.voice_id ?? 'hxxt-teacher-female'),
      roomId: Number(meta.room_id ?? 0),
      roomName: String(meta.room_name ?? ''),
      status: row.status === 'COMPLETED' ? 'FINISHED' : 'ACTIVE',
      history: msgRows.map((m) => ({
        messageId: m.message_no,
        speaker: m.speaker,
        content: m.content,
      })),
    };
  }
}
