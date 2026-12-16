import { OpenAiCompatibleProvider } from './openai-compatible.provider.js';

export function createDoubaoProvider(
  apiKey: string,
  defaultModel = 'doubao-1-5-pro-32k-250115',
  fetchImpl?: typeof fetch,
): OpenAiCompatibleProvider {
  return new OpenAiCompatibleProvider({
    providerName: 'doubao',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    apiKey,
    defaultModel,
    fetchImpl,
  });
}
