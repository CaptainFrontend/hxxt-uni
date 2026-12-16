import type mysql from 'mysql2/promise';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type {
  EvaluationRecord,
  EvaluationRepository,
  EvaluationStatus,
} from './evaluation.repository.js';
import type { ValidatedEvaluationOutput } from './evaluation.schema.js';

interface EvaluationRow extends RowDataPacket {
  id: number;
  session_id: number;
  user_id: number;
  total_score: string | number;
  grade: string;
  summary: string | null;
  strengths: unknown;
  weaknesses: unknown;
  suggestions: unknown;
  next_training: unknown;
  status: EvaluationStatus;
  model: string;
}

function toStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export class MysqlEvaluationRepository implements EvaluationRepository {
  constructor(private readonly pool: mysql.Pool) {}

  public async findBySessionId(sessionId: number): Promise<EvaluationRecord | null> {
    const [rows] = await this.pool.query<EvaluationRow[]>(
      `SELECT id, session_id, user_id, total_score, grade, summary,
              strengths, weaknesses, suggestions, next_training, status, model
       FROM ai_practice_evaluation
       WHERE session_id = ?
       LIMIT 1`,
      [sessionId],
    );

    const row = rows[0];
    if (!row) return null;

    return {
      id: Number(row.id),
      sessionId: Number(row.session_id),
      userId: Number(row.user_id),
      totalScore: Number(row.total_score),
      grade: row.grade,
      summary: row.summary ?? '',
      strengths: toStringArray(row.strengths),
      weaknesses: toStringArray(row.weaknesses),
      suggestions: toStringArray(row.suggestions),
      nextTraining: toStringArray(row.next_training),
      status: row.status,
      model: row.model,
    };
  }

  public async upsertProcessing(sessionId: number, userId: number, model: string): Promise<number> {
    const existing = await this.findBySessionId(sessionId);
    if (existing) {
      await this.pool.query(
        `UPDATE ai_practice_evaluation
         SET status = 'PROCESSING', model = ?, updated_at = NOW()
         WHERE id = ?`,
        [model, existing.id],
      );
      return existing.id;
    }

    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO ai_practice_evaluation (
         session_id, user_id, total_score, grade, summary,
         strengths, weaknesses, suggestions, next_training, status, model,
         created_at, updated_at
       ) VALUES (?, ?, 0, '', '', '[]', '[]', '[]', '[]', 'PROCESSING', ?, NOW(), NOW())`,
      [sessionId, userId, model],
    );

    return Number(result.insertId);
  }

  public async saveCompleted(
    evaluationId: number,
    result: ValidatedEvaluationOutput,
    model: string,
  ): Promise<void> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();

      await conn.query(
        `UPDATE ai_practice_evaluation
         SET total_score = ?, grade = ?, summary = ?,
             strengths = ?, weaknesses = ?, suggestions = ?, next_training = ?,
             status = 'COMPLETED', model = ?, updated_at = NOW()
         WHERE id = ?`,
        [
          result.total_score,
          result.grade,
          result.summary,
          JSON.stringify(result.strengths),
          JSON.stringify(result.weaknesses),
          JSON.stringify(result.suggestions),
          JSON.stringify(result.next_training),
          model,
          evaluationId,
        ],
      );

      await conn.query(`DELETE FROM ai_practice_score_detail WHERE evaluation_id = ?`, [
        evaluationId,
      ]);

      for (const dim of result.dimensions) {
        await conn.query(
          `INSERT INTO ai_practice_score_detail (
             evaluation_id, dimension_code, dimension_name, score, weight,
             reason, evidence, strengths, weaknesses, suggestions, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [
            evaluationId,
            dim.code,
            dim.name,
            dim.score,
            dim.weight,
            dim.reason,
            JSON.stringify(dim.evidence),
            JSON.stringify(dim.strengths),
            JSON.stringify(dim.weaknesses),
            JSON.stringify(dim.suggestions),
          ],
        );
      }

      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  public async markFailed(evaluationId: number, reason: string): Promise<void> {
    await this.pool.query(
      `UPDATE ai_practice_evaluation
       SET status = 'FAILED', summary = ?, updated_at = NOW()
       WHERE id = ?`,
      [reason.slice(0, 500), evaluationId],
    );
  }
}
