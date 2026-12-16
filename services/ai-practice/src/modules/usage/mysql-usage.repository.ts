import type mysql from 'mysql2/promise';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type {
  RecordUsageInput,
  UsageRecord,
  UsageRepository,
  UsageType,
} from './usage.repository.js';

interface UsageRow extends RowDataPacket {
  id: number;
  session_id: number;
  user_id: number;
  provider: string;
  model: string;
  usage_type: UsageType;
  input_units: string | number;
  output_units: string | number;
  cost: string | number;
  currency: string;
  request_id: string;
  created_at: Date;
}

function mapRow(row: UsageRow): UsageRecord {
  return {
    id: Number(row.id),
    sessionId: Number(row.session_id),
    userId: Number(row.user_id),
    provider: row.provider,
    model: row.model,
    usageType: row.usage_type,
    inputUnits: Number(row.input_units),
    outputUnits: Number(row.output_units),
    cost: Number(row.cost),
    currency: row.currency,
    requestId: row.request_id,
    createdAt: row.created_at,
  };
}

export class MysqlUsageRepository implements UsageRepository {
  constructor(private readonly pool: mysql.Pool) {}

  public async findByRequestId(requestId: string): Promise<UsageRecord | null> {
    if (!requestId) return null;
    const [rows] = await this.pool.query<UsageRow[]>(
      `SELECT id, session_id, user_id, provider, model, usage_type,
              input_units, output_units, cost, currency, request_id, created_at
       FROM ai_practice_usage
       WHERE request_id = ?
       LIMIT 1`,
      [requestId],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  public async insert(input: RecordUsageInput): Promise<UsageRecord> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO ai_practice_usage (
         session_id, user_id, provider, model, usage_type,
         input_units, output_units, cost, currency, request_id, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        input.sessionId,
        input.userId,
        input.provider,
        input.model,
        input.usageType,
        input.inputUnits,
        input.outputUnits,
        input.cost,
        input.currency,
        input.requestId,
      ],
    );

    return {
      id: Number(result.insertId),
      ...input,
      createdAt: new Date(),
    };
  }

  public async listBySessionId(sessionId: number): Promise<UsageRecord[]> {
    const [rows] = await this.pool.query<UsageRow[]>(
      `SELECT id, session_id, user_id, provider, model, usage_type,
              input_units, output_units, cost, currency, request_id, created_at
       FROM ai_practice_usage
       WHERE session_id = ?
       ORDER BY id ASC`,
      [sessionId],
    );
    return rows.map(mapRow);
  }
}
