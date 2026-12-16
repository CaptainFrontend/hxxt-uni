import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/infrastructure/config/env.js';
import { createLoggerOptions } from '../src/infrastructure/logger/logger.js';
import { SlidingWindowRateLimiter } from '../src/infrastructure/security/rate-limiter.js';
import type {
  PracticeSessionRepository,
  SessionContextRecord,
} from '../src/modules/session/session.repository.js';
import { LiveKitTokenService } from '../src/modules/voice/livekit-token.service.js';

function createSessionRepo(
  status: SessionContextRecord['status'] = 'ACTIVE',
): PracticeSessionRepository {
  const session: SessionContextRecord = {
    id: 1,
    sessionNo: 'AP202612080001',
    userId: 100,
    courseId: 10,
    scenarioId: 1001,
    roleId: 1,
    interactionMode: 'voice',
    status,
    totalTurns: 1,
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
        provider: '',
        model: '',
        inputTokens: 0,
        outputTokens: 0,
        traceId: '',
        createdAt: new Date(),
      };
    },
    async updateTurnAndSummary() {},
  };
}

describe('Security, Isolation & Rate Limit Tests (TASK-013)', () => {
  it('enforces room-scoped short-lived LiveKit token and rejects closed sessions', async () => {
    const closedRepo = createSessionRepo('COMPLETED');
    const tokenService = new LiveKitTokenService(
      closedRepo,
      'wss://livekit.example.com',
      'lk_key',
      'lk_secret',
      300,
    );

    await expect(tokenService.issueRoomToken('AP202612080001', 100)).rejects.toMatchObject({
      statusCode: 409,
    });

    const activeRepo = createSessionRepo('ACTIVE');
    const activeService = new LiveKitTokenService(
      activeRepo,
      'wss://livekit.example.com',
      'lk_key',
      'lk_secret',
      120,
    );
    const issued = await activeService.issueRoomToken('AP202612080001', 100, 120);
    const payloadJson = JSON.parse(
      Buffer.from(issued.token.split('.')[1] ?? '', 'base64url').toString('utf8'),
    ) as { exp: number; iat: number; video: { room: string } };

    expect(payloadJson.exp - payloadJson.iat).toBe(120);
    expect(payloadJson.video.room).toBe('practice_AP202612080001');
  });

  it('enforces sliding-window rate limiting', () => {
    const limiter = new SlidingWindowRateLimiter(3, 60_000);
    limiter.check('user_100', 1000);
    limiter.check('user_100', 1001);
    limiter.check('user_100', 1002);
    expect(() => limiter.check('user_100', 1003)).toThrow(/Too many requests/);
    // Different user is isolated
    expect(() => limiter.check('user_200', 1003)).not.toThrow();
  });

  it('configures logger redaction for sensitive headers and keys', () => {
    const opts = createLoggerOptions('info');
    expect(typeof opts).toBe('object');
    if (typeof opts === 'object' && opts !== null && 'redact' in opts) {
      const redact = opts.redact as { paths: string[] };
      expect(redact.paths).toContain('req.headers.authorization');
      expect(redact.paths).toContain('req.headers["x-service-secret"]');
      expect(redact.paths).toContain('*.apiKey');
    }
  });

  it('handles 20 concurrent health requests cleanly', async () => {
    const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
    const app = buildApp(config);

    const responses = await Promise.all(
      Array.from({ length: 20 }, () => app.inject({ method: 'GET', url: '/health' })),
    );

    expect(responses.every((r) => r.statusCode === 200)).toBe(true);
    await app.close();
  });
});
