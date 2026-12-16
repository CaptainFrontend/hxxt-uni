import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/infrastructure/config/env.js';
import { DialogueService } from '../src/modules/dialogue/dialogue.service.js';
import type {
  AppendMessageInput,
  PracticeMessageRecord,
  PracticeSessionRepository,
  SessionContextRecord,
  SessionStatus,
} from '../src/modules/session/session.repository.js';
import type { LlmProvider } from '../src/providers/llm/llm.interface.js';
import { LlmProviderRegistry } from '../src/providers/llm/llm-registry.js';

class InMemorySessionRepository implements PracticeSessionRepository {
  public session: SessionContextRecord;
  public messages: PracticeMessageRecord[] = [];
  private nextMsgId = 1;

  constructor(maxTurns = 15) {
    this.session = {
      id: 1,
      sessionNo: 'AP202612080001',
      userId: 100,
      courseId: 10,
      scenarioId: 1001,
      roleId: 1,
      interactionMode: 'text',
      status: 'CREATED',
      totalTurns: 0,
      promptVersion: 1,
      contextSummary: '',
      role: {
        id: 1,
        name: '小李',
        identity: '学生',
        personality: '抵触',
        speakingStyle: '口语',
        behaviorRules: ['保持学生身份'],
        knowledgeScope: [],
        forbiddenBehaviors: [],
        version: 1,
      },
      scenario: {
        id: 1001,
        courseId: 10,
        name: '课堂纪律管理',
        description: '处理课堂纪律',
        background: '学生玩手机',
        learnerIdentity: '教师',
        objectives: ['有效沟通'],
        difficulty: 'intermediate',
        maxTurns,
        duration: 600,
      },
    };
  }

  async findSessionContext(sessionNo: string, userId: number) {
    if (sessionNo === this.session.sessionNo && userId === this.session.userId) {
      return { ...this.session };
    }
    return null;
  }

  async updateSessionStatus(_sessionId: number, status: SessionStatus) {
    this.session.status = status;
  }

  async listMessages() {
    return [...this.messages].sort((a, b) => a.sequence - b.sequence);
  }

  async getNextSequence() {
    return this.messages.length + 1;
  }

  async appendMessage(input: AppendMessageInput): Promise<PracticeMessageRecord> {
    const rec: PracticeMessageRecord = {
      id: this.nextMsgId++,
      messageNo: input.messageNo,
      sessionId: input.sessionId,
      userId: input.userId,
      speaker: input.speaker,
      messageType: input.messageType,
      content: input.content,
      audioUrl: input.audioUrl ?? null,
      audioDuration: input.audioDuration ?? 0,
      sequence: input.sequence,
      provider: input.provider ?? '',
      model: input.model ?? '',
      inputTokens: input.inputTokens ?? 0,
      outputTokens: input.outputTokens ?? 0,
      traceId: input.traceId ?? '',
      createdAt: new Date(),
    };
    this.messages.push(rec);
    return rec;
  }

  async updateTurnAndSummary(_sessionId: number, totalTurns: number, contextSummary: string) {
    this.session.totalTurns = totalTurns;
    this.session.contextSummary = contextSummary;
  }
}

function createMockRegistry(): LlmProviderRegistry {
  const mockProvider: LlmProvider = {
    providerName: 'mock-llm',
    defaultModel: 'mock-v1',
    async complete() {
      return {
        content: '摘要',
        usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
        provider: 'mock-llm',
        model: 'mock-v1',
        traceId: 't1',
        latencyMs: 5,
      };
    },
    async *stream(req) {
      const lastUser = req.messages.at(-1)?.content ?? '';
      yield { type: 'delta', delta: '收到：' };
      yield { type: 'delta', delta: lastUser };
      yield {
        type: 'done',
        usage: { inputTokens: 20, outputTokens: 10, totalTokens: 30 },
        finishReason: 'stop',
      };
    },
  };
  const registry = new LlmProviderRegistry();
  registry.register(mockProvider, true);
  return registry;
}

describe('Dialogue Service & SSE Route (TASK-006)', () => {
  it('completes 10 consecutive turns with strict message ordering', async () => {
    const repo = new InMemorySessionRepository(15);
    const service = new DialogueService(repo, createMockRegistry());

    for (let turn = 1; turn <= 10; turn++) {
      const events = [];
      for await (const evt of service.streamTurn({
        sessionNo: 'AP202612080001',
        userId: 100,
        message: `第${turn}轮发言`,
      })) {
        events.push(evt);
      }
      const completeEvt = events.find((e) => e.event === 'message_complete');
      expect(completeEvt).toBeDefined();
    }

    expect(repo.session.status).toBe('ACTIVE');
    expect(repo.session.totalTurns).toBe(10);
    expect(repo.messages.length).toBe(20);
    expect(repo.messages.map((m) => m.sequence)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
  });

  it('rejects unauthorized internal SSE calls and cross-user session access', async () => {
    const repo = new InMemorySessionRepository();
    const service = new DialogueService(repo, createMockRegistry());
    const config = loadConfig({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      INTERNAL_SERVICE_SECRET: 'super-secret-key',
    });
    const app = buildApp(config, { dialogueService: service });

    const unauthRes = await app.inject({
      method: 'POST',
      url: '/internal/practice/chat/stream',
      payload: { session_id: 'AP202612080001', user_id: 100, message: '你好' },
    });
    expect(unauthRes.statusCode).toBe(401);

    const validRes = await app.inject({
      method: 'POST',
      url: '/internal/practice/chat/stream',
      headers: { 'x-service-secret': 'super-secret-key' },
      payload: { session_id: 'AP202612080001', user_id: 100, message: '你好' },
    });
    expect(validRes.statusCode).toBe(200);
    expect(validRes.body).toContain('event: message_start');
    expect(validRes.body).toContain('event: message_delta');
    expect(validRes.body).toContain('event: message_complete');
    expect(validRes.body).toContain('event: usage');

    // Cross-user access emits error inside SSE
    const crossUserRes = await app.inject({
      method: 'POST',
      url: '/internal/practice/chat/stream',
      headers: { 'x-service-secret': 'super-secret-key' },
      payload: { session_id: 'AP202612080001', user_id: 999, message: '越权' },
    });
    expect(crossUserRes.body).toContain('Session not found or access denied');

    await app.close();
  });
});
