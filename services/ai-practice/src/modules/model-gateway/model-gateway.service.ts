import { AppError, ErrorCode } from '../../common/errors.js';
import type { LlmProviderRegistry } from '../../providers/llm/llm-registry.js';
import type { ModelGatewayRepository } from './model-gateway.repository.js';
import type {
  DataClassification,
  ModelFallbackPolicy,
  ModelRequest,
  ModelResponse,
  ModelRouteRule,
  ModelTaskType,
  ModelUsageSummary,
  RegisteredModel,
} from './model-gateway.types.js';

function estimateMicroYuanCost(
  inputTokens: number,
  outputTokens: number,
  isPrivate: boolean,
): number {
  if (isPrivate) {
    return Math.round((inputTokens + outputTokens) * 0.2);
  }
  return Math.round(inputTokens * 0.8 + outputTokens * 2.0);
}

export class ModelGatewayService {
  public constructor(
    private readonly repo: ModelGatewayRepository,
    private readonly llmRegistry: LlmProviderRegistry,
  ) {}

  public async listModels(): Promise<RegisteredModel[]> {
    return this.repo.listModels();
  }

  public async createRoute(input: {
    taskType: ModelTaskType;
    dataLevel: DataClassification;
    modelId: number;
    priority: number;
    fallbackPolicy: ModelFallbackPolicy;
  }): Promise<{ id: number }> {
    const id = await this.repo.createRoute(input);
    return { id };
  }

  public async summarizeUsage(tenantId: number): Promise<ModelUsageSummary> {
    return this.repo.summarizeUsage(tenantId);
  }

  public async invoke(request: ModelRequest): Promise<ModelResponse<{ content: string }>> {
    const routes = await this.repo.findRoutes(request.taskType, request.dataClassification);
    if (routes.length === 0) {
      throw new AppError(
        `未找到匹配的模型路由规则: task=${request.taskType}, data=${request.dataClassification}`,
        ErrorCode.NOT_FOUND,
        404,
      );
    }

    // 数据治理硬边界：sensitive 数据绝不允许直接路由到云端模型，除非策略显式授权 ALLOW_CLOUD
    const eligibleRoutes: ModelRouteRule[] = [];
    for (const route of routes) {
      if (
        request.dataClassification === 'sensitive' &&
        route.providerType === 'cloud' &&
        route.fallbackPolicy !== 'ALLOW_CLOUD'
      ) {
        continue;
      }
      eligibleRoutes.push(route);
    }

    if (eligibleRoutes.length === 0) {
      await this.repo.recordRequest({
        tenantId: request.tenantId,
        userId: request.userId,
        traceId: request.traceId,
        taskType: request.taskType,
        dataLevel: request.dataClassification,
        modelId: routes[0]?.modelId ?? 0,
        latencyMs: 0,
        status: 'BLOCKED',
        errorCode: 'DATA_GOVERNANCE_BLOCKED',
      });
      throw new AppError(
        '敏感数据禁止未经授权路由至云端模型，请启用私有模型节点',
        ErrorCode.FORBIDDEN,
        403,
      );
    }

    let lastError: unknown = null;
    for (let i = 0; i < eligibleRoutes.length; i += 1) {
      const route = eligibleRoutes[i];
      if (!route) {
        continue;
      }
      const isFallback = i > 0;
      const startedAt = Date.now();

      try {
        const provider = this.llmRegistry.get(route.providerCode);
        const completion = await provider.complete({
          messages: request.input.messages,
          model: request.modelProfile ?? route.modelCode,
          temperature: request.input.temperature,
          maxTokens: request.input.maxTokens,
          timeoutMs: request.timeoutMs ?? 20_000,
          traceId: request.traceId,
        });

        const latencyMs = completion.latencyMs || Date.now() - startedAt;
        const requestId = await this.repo.recordRequest({
          tenantId: request.tenantId,
          userId: request.userId,
          traceId: request.traceId,
          taskType: request.taskType,
          dataLevel: request.dataClassification,
          modelId: route.modelId,
          latencyMs,
          status: 'SUCCEEDED',
        });

        const costAmount = estimateMicroYuanCost(
          completion.usage.inputTokens,
          completion.usage.outputTokens,
          route.providerType === 'private',
        );
        await this.repo.recordUsage({
          requestId,
          inputUnits: completion.usage.inputTokens,
          outputUnits: completion.usage.outputTokens,
          costAmount,
        });

        return {
          requestId,
          provider: route.providerCode,
          providerType: route.providerType,
          model: completion.model,
          output: { content: completion.content },
          usage: {
            inputTokens: completion.usage.inputTokens,
            outputTokens: completion.usage.outputTokens,
          },
          latencyMs,
          fallbackUsed: isFallback,
        };
      } catch (err) {
        lastError = err;
        await this.repo.recordRequest({
          tenantId: request.tenantId,
          userId: request.userId,
          traceId: request.traceId,
          taskType: request.taskType,
          dataLevel: request.dataClassification,
          modelId: route.modelId,
          latencyMs: Date.now() - startedAt,
          status: 'FAILED',
          errorCode: err instanceof AppError ? String(err.code) : 'PROVIDER_ERROR',
        });

        if (route.fallbackPolicy === 'PRIVATE_ONLY' || route.fallbackPolicy === 'NONE') {
          break;
        }
      }
    }

    if (request.dataClassification === 'sensitive') {
      throw new AppError(
        '私有模型调用失败，且敏感数据受数据治理策略保护禁止降级至云端模型',
        ErrorCode.FORBIDDEN,
        403,
      );
    }

    throw new AppError(
      `模型网关调用失败: ${lastError instanceof Error ? lastError.message : 'unknown error'}`,
      ErrorCode.INTERNAL_ERROR,
      502,
    );
  }
}
