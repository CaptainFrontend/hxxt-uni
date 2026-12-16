import { describe, expect, it } from 'vitest';
import {
  assembleDialogueMessages,
  compressHistoryIfNeeded,
} from '../src/modules/dialogue/context-assembler.js';
import type { RoleProfile } from '../src/modules/role/role.types.js';
import type { ScenarioProfile } from '../src/modules/scenario/scenario.types.js';
import type { LlmMessage, LlmProvider } from '../src/providers/llm/llm.interface.js';

const studentRole: RoleProfile = {
  id: 1,
  name: '小李',
  identity: '学生',
  personality: '有一定抵触情绪',
  speakingStyle: '自然口语，略带敷衍',
  behaviorRules: ['根据教师态度调整配合度', '不主动泄露所有问题'],
  knowledgeScope: ['课堂纪律规则'],
  forbiddenBehaviors: ['主动扮演老师'],
  version: 1,
};

const parentRole: RoleProfile = {
  id: 2,
  name: '张女士',
  identity: '家长',
  personality: '焦虑且关注孩子成绩',
  speakingStyle: '礼貌但语气急切',
  behaviorRules: ['追问具体改进措施'],
  knowledgeScope: ['家庭作业情况'],
  forbiddenBehaviors: ['脱离家长视角'],
  version: 1,
};

const scenario: ScenarioProfile = {
  id: 1001,
  courseId: 10,
  name: '课堂纪律管理训练',
  description: '处理课堂走神与顶嘴情况',
  background: '下午第二节课，学生频繁与同桌说话并拒绝收起手机。',
  learnerIdentity: '任课教师',
  objectives: ['判断课堂问题', '有效沟通', '避免激化矛盾'],
  difficulty: 'intermediate',
  maxTurns: 15,
  duration: 600,
};

describe('Role & Scenario Engine (TASK-005)', () => {
  it('builds distinct system prompts for different roles while keeping scenario rules', () => {
    const studentMsgs = assembleDialogueMessages({
      role: studentRole,
      scenario,
      roleState: { attitudeLevel: 'resistant', turnCount: 1 },
      history: [{ role: 'user', content: '小李，请把手机收起来。' }],
    });

    const parentMsgs = assembleDialogueMessages({
      role: parentRole,
      scenario,
      history: [{ role: 'user', content: '您好，关于孩子最近的情况我想沟通一下。' }],
    });

    const studentSys = studentMsgs[0]?.content ?? '';
    const parentSys = parentMsgs[0]?.content ?? '';

    expect(studentSys).toContain('小李');
    expect(studentSys).toContain('自然口语，略带敷衍');
    expect(studentSys).toContain('课堂纪律管理训练');
    expect(studentSys).toContain('角色一致性铁律');

    expect(parentSys).toContain('张女士');
    expect(parentSys).toContain('礼貌但语气急切');
    expect(parentSys).not.toContain('小李');
  });

  it('compresses long dialogue history into context summary', async () => {
    const history: LlmMessage[] = Array.from({ length: 24 }, (_, idx) => ({
      role: idx % 2 === 0 ? 'user' : 'assistant',
      content: `第 ${idx + 1} 条消息`,
    }));

    const mockProvider: LlmProvider = {
      providerName: 'mock',
      defaultModel: 'mock-model',
      async complete() {
        return {
          content: '学员尝试安抚学生情绪，学生态度略有缓和。',
          usage: { inputTokens: 50, outputTokens: 20, totalTokens: 70 },
          provider: 'mock',
          model: 'mock-model',
          traceId: 'trace-1',
          latencyMs: 10,
        };
      },
      async *stream() {
        yield { type: 'done' };
      },
    };

    const compressed = await compressHistoryIfNeeded({
      history,
      existingSummary: '',
      provider: mockProvider,
      maxMessagesBeforeCompress: 20,
      keepRecentCount: 10,
    });

    expect(compressed.compressed).toBe(true);
    expect(compressed.retainedHistory.length).toBe(10);
    expect(compressed.summary).toContain('学生态度略有缓和');
  });
});
