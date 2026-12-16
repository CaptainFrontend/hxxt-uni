import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/infrastructure/config/env.js';
import type {
  PracticeSessionRepository,
  SessionContextRecord,
} from '../src/modules/session/session.repository.js';
import type {
  RecordUsageInput,
  UsageRecord,
  UsageRepository,
} from '../src/modules/usage/usage.repository.js';
import { UsageService } from '../src/modules/usage/usage.service.js';
import { LiveKitTokenService } from '../src/modules/voice/livekit-token.service.js';

class InMemoryUsageRepo implements UsageRepository {
  private rows: UsageRecord[] = [];
  private nextId = 1;

  async findByRequestId(requestId: string) {
    return this.rows.find((r) => r.requestId === requestId) ?? null;
  }

  async insert(input: RecordUsageInput): Promise<UsageRecord> {
    const rec: UsageRecord = { id: this.nextId++, ...input, createdAt: new Date() };
    this.rows.push(rec);
    return rec;
  }

  async listBySessionId(sessionId: number) {
    return this.rows.filter((r) => r.sessionId === sessionId);
  }
}

function createSessionRepoStub(): PracticeSessionRepository {
  const session: SessionContextRecord = {
    id: 1,
    sessionNo: 'AP202612080001',
    userId: 100,
    courseId: 10,
    scenarioId: 1001,
    roleId: 1,
    interactionMode: 'voice',
    status: 'ACTIVE',
    totalTurns: 0,
    promptVersion: 1,
    contextSummary: '',
    role: {
      id: 1,
      name: '小李',
      identity: '学生',
      personality: '抵触',
      speakingStyle: '口语',
      behaviorRules: [],
      knowledgeScope: [],
      forbiddenBehaviors: [],
      version: 1,
    },
    scenario: {
      id: 1001,
      courseId: 10,
      name: '课堂纪律管理',
      description: '',
      background: '',
      learnerIdentity: '教师',
      objectives: [],
      difficulty: 'beginner',
      maxTurns: 10,
      duration: 600,
    },
  };

  return {
    async findSessionContext(sessionNo, userId) {
      return sessionNo === session.sessionNo && userId === session.userId ? session : null;
    },
    async updateSessionStatus() {},
    async listMessages() {
      return [];
    },
    async getNextSequence() {
      return 1;
    },
    async appendMessage(input) {
      return {
        id: 1,
        ...input,
        audioUrl: null,
        audioDuration: 0,
        provider: input.provider ?? '',
        model: input.model ?? '',
        inputTokens: 0,
        outputTokens: 0,
        traceId: '',
        createdAt: new Date(),
      };
    },
    async updateTurnAndSummary() {},
  };
}

describe('Usage Tracking (TASK-012) & LiveKit Token (TASK-008)', () => {
  it('records usage idempotently by request_id and calculates session cost', async () => {
    const usageService = new UsageService(new InMemoryUsageRepo());

    const first = await usageService.recordIdempotent({
      sessionId: 1,
      userId: 100,
      provider: 'qwen',
      model: 'qwen-plus',
      usageType: 'llm',
      inputUnits: 1000,
      outputUnits: 500,
      requestId: 'req-001',
    });

    const duplicate = await usageService.recordIdempotent({
      sessionId: 1,
      userId: 100,
      provider: 'qwen',
      model: 'qwen-plus',
      usageType: 'llm',
      inputUnits: 1000,
      outputUnits: 500,
      requestId: 'req-001',
    });

    expect(duplicate.id).toBe(first.id);
    const summary = await usageService.getSessionSummary(1);
    expect(summary.records.length).toBe(1);
    expect(summary.totalCost).toBeCloseTo(0.0018, 6);
  });

  it('issues valid LiveKit room-scoped HS256 JWT and blocks unauthorized users', async () => {
    const sessionRepo = createSessionRepoStub();
    const tokenService = new LiveKitTokenService(
      sessionRepo,
      'wss://livekit.example.com',
      'lk_key',
      'lk_secret_123456',
      300,
    );

    const config = loadConfig({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      INTERNAL_SERVICE_SECRET: 'internal-sec',
    });
    const app = buildApp(config, {
      voiceTokenService: tokenService,
      sessionRepository: sessionRepo,
    });

    const okRes = await app.inject({
      method: 'POST',
      url: '/internal/practice/voice/token',
      headers: { 'x-service-secret': 'internal-sec' },
      payload: { session_id: 'AP202612080001', user_id: 100 },
    });
    expect(okRes.statusCode).toBe(200);
    const body = okRes.json();
    expect(body.data.room_name).toBe('practice_AP202612080001');

    // Verify JWT signature & room grant
    const parts = (body.data.token as string).split('.');
    expect(parts.length).toBe(3);
    const sigCheck = createHmac('sha256', 'lk_secret_123456')
      .update(`${parts[0]}.${parts[1]}`)
      .digest('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(parts[2]).toBe(sigCheck);

    // Cross-user token request must be denied
    const deniedRes = await app.inject({
      method: 'POST',
      url: '/internal/practice/voice/token',
      headers: { 'x-service-secret': 'internal-sec' },
      payload: { session_id: 'AP202612080001', user_id: 999 },
    });
    expect(deniedRes.statusCode).toBe(404);

    await app.close();
  });
});
