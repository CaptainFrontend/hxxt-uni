import { AppError, ErrorCode } from '../../common/errors.js';
import type { LlmProvider } from './llm.interface.js';

export class LlmProviderRegistry {
  private readonly providers = new Map<string, LlmProvider>();
  private defaultProviderName: string | null = null;

  public register(provider: LlmProvider, isDefault = false): void {
    this.providers.set(provider.providerName, provider);
    if (isDefault || this.defaultProviderName === null) {
      this.defaultProviderName = provider.providerName;
    }
  }

  public get(providerName?: string): LlmProvider {
    const targetName = providerName ?? this.defaultProviderName;
    if (!targetName) {
      throw new AppError('No LLM provider registered', ErrorCode.INTERNAL_ERROR, 500);
    }
    const provider = this.providers.get(targetName);
    if (!provider) {
      throw new AppError(`Unknown LLM provider: ${targetName}`, ErrorCode.BAD_REQUEST, 400);
    }
    return provider;
  }

  public list(): string[] {
    return Array.from(this.providers.keys());
  }
}
