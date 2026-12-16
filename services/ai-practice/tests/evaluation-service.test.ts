import { describe, expect, it, vi } from 'vitest';
import type { DifyClient } from '../src/integrations/dify/dify.client.js';
import type {
  EvaluationRecord,
  EvaluationRepository,
} from '../src/modules/evaluation/evaluation.repository.js';
import { EvaluationService } from '../src/modules/evaluation/evaluation.service.js';
import type { ValidatedEvaluationOutput } from '../src/modules/evaluation/evaluation.schema.js';
import type {
  PracticeMessageRecord,
  PracticeSessionRepository,
  SessionContextRecord,
} from '../src/modules/session/session.repository.js';

class InMemoryEvalRepo implements EvaluationRepository {
  public record: EvaluationRecord | null = null;
  public lastSavedDetails: ValidatedEvaluationOutput | null = null;

  async findBySessionId(sessionId: number) {
    if (this.record && this.record.sessionId === sessionId) {
      return { ...this.record };
    }
    return null;
  }

  async upsertProcessing(sessionId: number, userId: number, model: string) {
    if (!this.record) {
      this.record = {
        id: 1,
        sessionId,
        userId,
        totalScore: 0,
        grade: '',
        summary: '',
        strengths: [],
        weaknesses: [],
        suggestions: [],
        nextTraining: [],
        status: 'PROCESSING',
        model,
      };
    } else {
      this.record.status = 'PROCESSING';
    }
    return this.record.id;
  }

  async saveCompleted(_id: number, result: ValidatedEvaluationOutput, model: string) {
    if (!this.record) return;
    this.lastSavedDetails = result;
    this.record = {
      ...this.record,
      totalScore: result.total_score,
      grade: result.grade,
      summary: result.summary,
      strengths: result.strengths,
      weaknesses: result.weaknesses,
      suggestions: result.suggestions,
      nextTraining: result.next_training,
      status: 'COMPLETED',
      model,
    };
  }

  async markFailed(_id: number, reason: string) {
    if (this.record) {
      this.record.status = 'FAILED';
      this.record.summary = reason;
    }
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
    interactionMode: 'text',
    status: 'FINISHING',
    totalTurns: 2,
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
      objectives: ['有效沟通'],
      difficulty: 'beginner',
      maxTurns: 10,
      duration: 600,
    },
  };

  const messages: PracticeMessageRecord[] = [
    {
      id: 1,
      messageNo: 'MSG_USER_1',
      sessionId: 1,
      userId: 100,
      speaker: 'user',
      messageType: 'text',
      content: '小李，我们先课后聊一下手机的问题，好吗？',
      audioUrl: null,
      audioDuration: 0,
      sequence: 1,
      provider: '',
      model: '',
      inputTokens: 0,
      outputTokens: 0,
      traceId: '',
      createdAt: new Date(),
    },
    {
      id: 2,
      messageNo: 'MSG_AI_1',
      sessionId: 1,
      userId: 100,
      speaker: 'assistant',
      messageType: 'text',
      content: '好吧，老师。',
      audioUrl: null,
      audioDuration: 0,
      sequence: 2,
      provider: 'qwen',
      model: 'qwen-plus',
      inputTokens: 10,
      outputTokens: 5,
      traceId: 't1',
      createdAt: new Date(),
    },
  ];

  return {
    async findSessionContext(sessionNo, userId) {
      return sessionNo === session.sessionNo && userId === session.userId ? session : null;
    },
    async updateSessionStatus(_id, status) {
      session.status = status;
    },
    async listMessages() {
      return messages;
    },
    async getNextSequence() {
      return 3;
    },
    async appendMessage() {
      throw new Error('Not used');
    },
    async updateTurnAndSummary() {},
  };
}

describe('Dify Evaluation Service (TASK-007)', () => {
  it('validates schema, binds learner evidence, and prevents duplicate scoring', async () => {
    const runWorkflowMock = vi.fn().mockResolvedValue({
      workflowRunId: 'wf-1',
      taskId: 'task-1',
      status: 'succeeded',
      outputs: {
        result: {
          total_score: 85,
          dimensions: [
            {
              code: 'communication',
              name: '表达与沟通能力',
              score: 85,
              weight: 100,
              reason: '语气平和且尊重学生',
              evidence: [{ message_id: 'MSG_USER_1', quote: '我们先课后聊一下手机的问题' }],
              strengths: ['尊重学生'],
              weaknesses: [],
              suggestions: ['可进一步明确课堂规则'],
            },
          ],
          summary: '整体表现良好',
          strengths: ['沟通得体'],
          weaknesses: [],
          suggestions: ['加强规则重申'],
          next_training: ['突发课堂冲突处理'],
        },
      },
    });

    const difyClient: DifyClient = { runWorkflow: runWorkflowMock };
    const evalRepo = new InMemoryEvalRepo();
    const service = new EvaluationService(createSessionRepoStub(), evalRepo, difyClient);

    const first = await service.evaluateSession('AP202612080001', 100);
    expect(first.status).toBe('COMPLETED');
    expect(first.totalScore).toBe(85);
    expect(first.grade).toBe('A');
    expect(runWorkflowMock).toHaveBeenCalledTimes(1);

    // Idempotent second call must not invoke Dify again
    const second = await service.evaluateSession('AP202612080001', 100);
    expect(second.totalScore).toBe(85);
    expect(runWorkflowMock).toHaveBeenCalledTimes(1);
  });

  it('rejects fabricated or assistant message_id in evidence and marks FAILED', async () => {
    const difyClient: DifyClient = {
      runWorkflow: vi.fn().mockResolvedValue({
        workflowRunId: 'wf-2',
        taskId: 'task-2',
        status: 'succeeded',
        outputs: {
          result: {
            total_score: 90,
            dimensions: [
              {
                code: 'communication',
                name: '表达与沟通能力',
                score: 90,
                weight: 100,
                reason: '引用了 AI 发言作为学员证据',
                evidence: [{ message_id: 'MSG_AI_1', quote: '好吧，老师。' }],
              },
            ],
            summary: '异常证据',
          },
        },
      }),
    };

    const evalRepo = new InMemoryEvalRepo();
    const service = new EvaluationService(createSessionRepoStub(), evalRepo, difyClient);

    await expect(service.evaluateSession('AP202612080001', 100)).rejects.toThrow(
      /invalid or non-learner message_id/,
    );
    expect(evalRepo.record?.status).toBe('FAILED');
  });
});
