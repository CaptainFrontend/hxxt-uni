import type { UsageRecord, UsageRepository, UsageType } from './usage.repository.js';

export interface ModelPricing {
  inputPricePerUnit: number;
  outputPricePerUnit: number;
  unitScale: number; // e.g. 1000 for per-1k-tokens, 60 for per-minute-seconds
}

const DEFAULT_PRICING: Record<string, ModelPricing> = {
  'qwen:qwen-plus': { inputPricePerUnit: 0.0008, outputPricePerUnit: 0.002, unitScale: 1000 },
  'deepseek:deepseek-chat': {
    inputPricePerUnit: 0.002,
    outputPricePerUnit: 0.008,
    unitScale: 1000,
  },
  'doubao:doubao-1-5-pro-32k-250115': {
    inputPricePerUnit: 0.0008,
    outputPricePerUnit: 0.002,
    unitScale: 1000,
  },
  'stt:default': { inputPricePerUnit: 0.0033, outputPricePerUnit: 0, unitScale: 60 },
  'tts:default': { inputPricePerUnit: 0.002, outputPricePerUnit: 0, unitScale: 1000 },
};

export function estimateCost(
  provider: string,
  model: string,
  usageType: UsageType,
  inputUnits: number,
  outputUnits: number,
): number {
  const key = `${provider}:${model}`;
  const fallbackKey = `${usageType}:default`;
  const pricing = DEFAULT_PRICING[key] ??
    DEFAULT_PRICING[fallbackKey] ?? {
      inputPricePerUnit: 0.001,
      outputPricePerUnit: 0.002,
      unitScale: 1000,
    };

  const inputCost = (Math.max(0, inputUnits) / pricing.unitScale) * pricing.inputPricePerUnit;
  const outputCost = (Math.max(0, outputUnits) / pricing.unitScale) * pricing.outputPricePerUnit;
  return Math.round((inputCost + outputCost) * 1_000_000) / 1_000_000;
}

export class UsageService {
  constructor(private readonly usageRepo: UsageRepository) {}

  public async recordIdempotent(input: {
    sessionId: number;
    userId: number;
    provider: string;
    model: string;
    usageType: UsageType;
    inputUnits: number;
    outputUnits: number;
    requestId: string;
    currency?: string;
  }): Promise<UsageRecord> {
    if (input.requestId) {
      const existing = await this.usageRepo.findByRequestId(input.requestId);
      if (existing) {
        return existing;
      }
    }

    const cost = estimateCost(
      input.provider,
      input.model,
      input.usageType,
      input.inputUnits,
      input.outputUnits,
    );

    return this.usageRepo.insert({
      sessionId: input.sessionId,
      userId: input.userId,
      provider: input.provider,
      model: input.model,
      usageType: input.usageType,
      inputUnits: input.inputUnits,
      outputUnits: input.outputUnits,
      cost,
      currency: input.currency ?? 'CNY',
      requestId: input.requestId,
    });
  }

  public async getSessionSummary(sessionId: number): Promise<{
    sessionId: number;
    totalCost: number;
    currency: string;
    records: UsageRecord[];
  }> {
    const records = await this.usageRepo.listBySessionId(sessionId);
    const totalCost =
      Math.round(records.reduce((sum, r) => sum + r.cost, 0) * 1_000_000) / 1_000_000;
    return {
      sessionId,
      totalCost,
      currency: records[0]?.currency ?? 'CNY',
      records,
    };
  }
}
