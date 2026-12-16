import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { ModelGatewayRepository } from './model-gateway.repository.js';
import type {
  DataClassification,
  ModelFallbackPolicy,
  ModelProviderType,
  ModelRouteRule,
  ModelTaskType,
  ModelUsageSummary,
  RegisteredModel,
} from './model-gateway.types.js';

interface ModelRow extends RowDataPacket {
  id: number;
  model_code: string;
  model_type: string;
  provider_id: number;
  provider_code: string;
  provider_type: ModelProviderType;
  capabilities: string | string[] | null;
  status: number;
}

interface RouteRow extends RowDataPacket {
  id: number;
  task_type: ModelTaskType;
  data_level: DataClassification;
  model_id: number;
  model_code: string;
  provider_code: string;
  provider_type: ModelProviderType;
  priority: number;
  fallback_policy: ModelFallbackPolicy;
  enabled: number;
}

interface UsageSummaryRow extends RowDataPacket {
  total_requests: number;
  succeeded_requests: number;
  blocked_requests: number;
  total_input_units: string | number | null;
  total_output_units: string | number | null;
  total_cost_amount: string | number | null;
}

function parseCapabilities(val: string | string[] | null): string[] {
  if (Array.isArray(val)) {
    return val.map(String);
  }
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed: unknown = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export class MysqlModelGatewayRepository implements ModelGatewayRepository {
  public constructor(private readonly pool: Pool) {}

  public async listModels(): Promise<RegisteredModel[]> {
    const [rows] = await this.pool.query<ModelRow[]>(
      `SELECT m.id, m.model_code, m.model_type, m.provider_id,
              p.code AS provider_code, p.provider_type, m.capabilities, m.status
       FROM model_registry m
       INNER JOIN model_providers p ON p.id = m.provider_id
       WHERE m.status = 1 AND p.status = 1
       ORDER BY m.id ASC`,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      modelCode: r.model_code,
      modelType: r.model_type,
      providerId: Number(r.provider_id),
      providerCode: r.provider_code,
      providerType: r.provider_type,
      capabilities: parseCapabilities(r.capabilities),
      status: Number(r.status),
    }));
  }

  public async findRoutes(
    taskType: ModelTaskType,
    dataLevel: DataClassification,
  ): Promise<ModelRouteRule[]> {
    const [rows] = await this.pool.query<RouteRow[]>(
      `SELECT r.id, r.task_type, r.data_level, r.model_id,
              m.model_code, p.code AS provider_code, p.provider_type,
              r.priority, r.fallback_policy, r.enabled
       FROM model_routes r
       INNER JOIN model_registry m ON m.id = r.model_id
       INNER JOIN model_providers p ON p.id = m.provider_id
       WHERE r.task_type = ? AND r.data_level = ? AND r.enabled = 1 AND m.status = 1 AND p.status = 1
       ORDER BY r.priority ASC, r.id ASC`,
      [taskType, dataLevel],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      taskType: r.task_type,
      dataLevel: r.data_level,
      modelId: Number(r.model_id),
      modelCode: r.model_code,
      providerCode: r.provider_code,
      providerType: r.provider_type,
      priority: Number(r.priority),
      fallbackPolicy: r.fallback_policy,
      enabled: Number(r.enabled) === 1,
    }));
  }

  public async createRoute(input: {
    taskType: ModelTaskType;
    dataLevel: DataClassification;
    modelId: number;
    priority: number;
    fallbackPolicy: ModelFallbackPolicy;
  }): Promise<number> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO model_routes (task_type, data_level, model_id, priority, fallback_policy, enabled)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [input.taskType, input.dataLevel, input.modelId, input.priority, input.fallbackPolicy],
    );
    return Number(res.insertId);
  }

  public async recordRequest(input: {
    tenantId: number;
    userId: number;
    traceId: string;
    taskType: ModelTaskType;
    dataLevel: DataClassification;
    modelId: number;
    latencyMs: number;
    status: 'SUCCEEDED' | 'FAILED' | 'BLOCKED';
    errorCode?: string;
  }): Promise<number> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO model_requests (tenant_id, user_id, trace_id, task_type, data_level, model_id, latency_ms, status, error_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.userId,
        input.traceId,
        input.taskType,
        input.dataLevel,
        input.modelId,
        input.latencyMs,
        input.status,
        input.errorCode ?? '',
      ],
    );
    return Number(res.insertId);
  }

  public async recordUsage(input: {
    requestId: number;
    inputUnits: number;
    outputUnits: number;
    costAmount: number;
  }): Promise<void> {
    await this.pool.query(
      `INSERT INTO model_usage_records (request_id, input_units, output_units, cost_amount)
       VALUES (?, ?, ?, ?)`,
      [input.requestId, input.inputUnits, input.outputUnits, input.costAmount],
    );
  }

  public async summarizeUsage(tenantId: number): Promise<ModelUsageSummary> {
    const [rows] = await this.pool.query<UsageSummaryRow[]>(
      `SELECT
         COUNT(r.id) AS total_requests,
         COALESCE(SUM(CASE WHEN r.status = 'SUCCEEDED' THEN 1 ELSE 0 END), 0) AS succeeded_requests,
         COALESCE(SUM(CASE WHEN r.status = 'BLOCKED' THEN 1 ELSE 0 END), 0) AS blocked_requests,
         COALESCE(SUM(u.input_units), 0) AS total_input_units,
         COALESCE(SUM(u.output_units), 0) AS total_output_units,
         COALESCE(SUM(u.cost_amount), 0) AS total_cost_amount
       FROM model_requests r
       LEFT JOIN model_usage_records u ON u.request_id = r.id
       WHERE r.tenant_id = ?`,
      [tenantId],
    );
    const row = rows[0];
    return {
      totalRequests: Number(row?.total_requests ?? 0),
      succeededRequests: Number(row?.succeeded_requests ?? 0),
      blockedRequests: Number(row?.blocked_requests ?? 0),
      totalInputUnits: Number(row?.total_input_units ?? 0),
      totalOutputUnits: Number(row?.total_output_units ?? 0),
      totalCostAmount: Number(row?.total_cost_amount ?? 0),
    };
  }
}
