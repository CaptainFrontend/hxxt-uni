import { describe, expect, it } from 'vitest';
import { LlmProviderError } from '../src/providers/llm/llm-errors.js';
import { LlmProviderRegistry } from '../src/providers/llm/llm-registry.js';
import { createDeepSeekProvider } from '../src/providers/llm/deepseek.provider.js';
import { createQwenProvider } from '../src/providers/llm/qwen.provider.js';

describe('LLM Provider Adapter & Registry (TASK-004)', () => {
  it('completes a chat request and extracts token usage', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '你好，请问有什么问题？' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 15, completion_tokens: 10, total_tokens: 25 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );

    const qwen = createQwenProvider('test-key', 'qwen-plus', mockFetch);
    const result = await qwen.complete({
      messages: [{ role: 'user', content: '同学你好' }],
    });

    expect(result.provider).toBe('qwen');
    expect(result.model).toBe('qwen-plus');
    expect(result.content).toBe('你好，请问有什么问题？');
    expect(result.usage.totalTokens).toBe(25);
  });

  it('streams SSE deltas and final usage', async () => {
    const encoder = new TextEncoder();
    const sseBody = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"老师"}}]}\n\n'));
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"好"}}]}\n\n'));
        controller.enqueue(
          encoder.encode(
            'data: {"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":10,"completion_tokens":2,"total_tokens":12}}\n\n',
          ),
        );
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });

    const mockFetch: typeof fetch = async () => new Response(sseBody, { status: 200 });
    const deepseek = createDeepSeekProvider('test-key', 'deepseek-chat', mockFetch);

    const deltas: string[] = [];
    let totalTokens = 0;
    for await (const chunk of deepseek.stream({
      messages: [{ role: 'user', content: '开始训练' }],
    })) {
      if (chunk.type === 'delta' && chunk.delta) {
        deltas.push(chunk.delta);
      } else if (chunk.type === 'done' && chunk.usage) {
        totalTokens = chunk.usage.totalTokens;
      }
    }

    expect(deltas.join('')).toBe('老师好');
    expect(totalTokens).toBe(12);
  });

  it('classifies 401 and 429 HTTP errors properly', async () => {
    const authFetch: typeof fetch = async () => new Response('Unauthorized', { status: 401 });
    const rateFetch: typeof fetch = async () => new Response('Rate limit', { status: 429 });

    const qwenAuth = createQwenProvider('bad-key', 'qwen-plus', authFetch);
    await expect(
      qwenAuth.complete({ messages: [{ role: 'user', content: 'hi' }] }),
    ).rejects.toMatchObject({ category: 'AUTH', statusCode: 401 });

    const qwenRate = createQwenProvider('key', 'qwen-plus', rateFetch);
    await expect(
      qwenRate.complete({ messages: [{ role: 'user', content: 'hi' }] }),
    ).rejects.toBeInstanceOf(LlmProviderError);
  });

  it('switches providers dynamically via registry', () => {
    const registry = new LlmProviderRegistry();
    const qwen = createQwenProvider('k1');
    const deepseek = createDeepSeekProvider('k2');

    registry.register(qwen, true);
    registry.register(deepseek);

    expect(registry.get().providerName).toBe('qwen');
    expect(registry.get('deepseek').providerName).toBe('deepseek');
    expect(registry.list()).toEqual(['qwen', 'deepseek']);
  });
});
