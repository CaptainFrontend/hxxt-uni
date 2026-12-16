import type {
  DataClassification,
  ModelFallbackPolicy,
  ModelRouteRule,
  ModelTaskType,
  ModelUsageSummary,
  RegisteredModel,
} from './model-gateway.types.js';

export interface ModelGatewayRepository {
  listModels(): Promise<RegisteredModel[]>;
  findRoutes(taskType: ModelTaskType, dataLevel: DataClassification): Promise<ModelRouteRule[]>;
  createRoute(input: {
    taskType: ModelTaskType;
    dataLevel: DataClassification;
    modelId: number;
    priority: number;
    fallbackPolicy: ModelFallbackPolicy;
  }): Promise<number>;
  recordRequest(input: {
    tenantId: number;
    userId: number;
    traceId: string;
    taskType: ModelTaskType;
    dataLevel: DataClassification;
    modelId: number;
    latencyMs: number;
    status: 'SUCCEEDED' | 'FAILED' | 'BLOCKED';
    errorCode?: string;
  }): Promise<number>;
  recordUsage(input: {
    requestId: number;
    inputUnits: number;
    outputUnits: number;
    costAmount: number;
  }): Promise<void>;
  summarizeUsage(tenantId: number): Promise<ModelUsageSummary>;
}
