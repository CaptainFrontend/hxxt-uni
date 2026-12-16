import { OpenAiCompatibleProvider } from './openai-compatible.provider.js';

export function createPrivateVllmProvider(
  baseUrl: string,
  apiKey: string,
  defaultModel = 'private-qwen2.5-14b',
  fetchImpl?: typeof fetch,
): OpenAiCompatibleProvider {
  return new OpenAiCompatibleProvider({
    providerName: 'private-vllm',
    baseUrl,
    apiKey: apiKey || 'vllm-local-token',
    defaultModel,
    fetchImpl,
  });
}
