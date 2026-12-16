import { OpenAiCompatibleProvider } from './openai-compatible.provider.js';

export function createDeepSeekProvider(
  apiKey: string,
  defaultModel = 'deepseek-chat',
  fetchImpl?: typeof fetch,
): OpenAiCompatibleProvider {
  return new OpenAiCompatibleProvider({
    providerName: 'deepseek',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey,
    defaultModel,
    fetchImpl,
  });
}
