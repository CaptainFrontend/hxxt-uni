import { OpenAiCompatibleProvider } from './openai-compatible.provider.js';

export function createQwenProvider(
  apiKey: string,
  defaultModel = 'qwen-plus',
  fetchImpl?: typeof fetch,
): OpenAiCompatibleProvider {
  return new OpenAiCompatibleProvider({
    providerName: 'qwen',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey,
    defaultModel,
    fetchImpl,
  });
}
