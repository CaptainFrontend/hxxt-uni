import { describe, expect, it } from 'vitest';
import type { EduGameConfig } from '../src/modules/edu-engines/edu-engines.types.js';
import {
  evaluateGamePlay,
  gradeInteractiveQuestion,
} from '../src/modules/edu-engines/exercise-grader.js';

describe('TASK-306 & TASK-307: 7 Interactive Question Types & 5 Gamification Evaluators', () => {
  it('auto-grades all 7 interactive question types accurately with explanations', () => {
    // 1. single_choice
    const r1 = gradeInteractiveQuestion(
      {
        questionType: 'single_choice',
        answer: { correct: 'B' },
        score: 10,
        explanation: '结论先行',
      },
      'B',
    );
    expect(r1.isCorrect).toBe(true);
    expect(r1.score).toBe(10);

    // 2. multiple_choice
    const r2 = gradeInteractiveQuestion(
      {
        questionType: 'multiple_choice',
        answer: { correct: ['A', 'C'] },
        score: 10,
        explanation: '',
      },
      ['C', 'A'],
    );
    expect(r2.isCorrect).toBe(true);

    // 3. true_false
    const r3 = gradeInteractiveQuestion(
      { questionType: 'true_false', answer: { correct: 'false' }, score: 10, explanation: '' },
      'true',
    );
    expect(r3.isCorrect).toBe(false);
    expect(r3.score).toBe(0);

    // 4. fill_blank
    const r4 = gradeInteractiveQuestion(
      {
        questionType: 'fill_blank',
        answer: {
          blanks: [
            ['目标', 'KPI'],
            ['数据', '指标'],
          ],
        },
        score: 10,
        explanation: '',
      },
      ['KPI', '数据'],
    );
    expect(r4.isCorrect).toBe(true);

    // 5. drag_sort
    const r5 = gradeInteractiveQuestion(
      {
        questionType: 'drag_sort',
        answer: { order: ['opening', 'achievements', 'problems', 'next_plan'] },
        score: 20,
        explanation: '',
      },
      ['opening', 'achievements', 'problems', 'next_plan'],
    );
    expect(r5.isCorrect).toBe(true);
    expect(r5.score).toBe(20);

    // 6. matching
    const r6 = gradeInteractiveQuestion(
      {
        questionType: 'matching',
        answer: { pairs: { 直属领导: '执行落地', 部门负责人: '业务成果与数据' } },
        score: 10,
        explanation: '',
      },
      { 直属领导: '执行落地', 部门负责人: '业务成果与数据' },
    );
    expect(r6.isCorrect).toBe(true);

    // 7. text_rewrite
    const r7Good = gradeInteractiveQuestion(
      {
        questionType: 'text_rewrite',
        answer: {
          requiredKeywords: ['转化率', '优化'],
          forbiddenVagueWords: ['明显提升', '差不多'],
          requireMetrics: true,
          minLength: 15,
        },
        score: 20,
        explanation: '避免空泛表达',
      },
      '通过优化线索跟进流程，本季度转化率从12%提升至18.5%，新增签约32单。',
    );
    expect(r7Good.isCorrect).toBe(true);
    expect(r7Good.score).toBe(20);

    const r7Vague = gradeInteractiveQuestion(
      {
        questionType: 'text_rewrite',
        answer: {
          requiredKeywords: ['转化率', '优化'],
          forbiddenVagueWords: ['明显提升'],
          requireMetrics: true,
          minLength: 15,
        },
        score: 20,
        explanation: '',
      },
      '本季度明显提升。',
    );
    expect(r7Vague.isCorrect).toBe(false);
    expect(r7Vague.feedback).toContain('量化数据');
  });

  it('evaluates all 5 required games with pass threshold, hint penalty, points, and badges', () => {
    const base = {
      id: 1,
      tenantId: 1,
      courseId: 1,
      description: '',
      levelNo: 1,
      passScore: 60,
      pointsReward: 50,
      hints: ['先看结论'],
      status: 'ACTIVE',
    };

    const g1: EduGameConfig = {
      ...base,
      gameCode: 'structure_puzzle',
      title: '述职结构拼图',
      badgeCode: 'BADGE_STRUCTURE_MASTER',
      config: { expectedOrder: ['职责', '成果', '问题', '规划'] },
    };
    const res1 = evaluateGamePlay(g1, { order: ['职责', '成果', '问题', '规划'] }, 0, 25);
    expect(res1.passed).toBe(true);
    expect(res1.pointsEarned).toBe(50);
    expect(res1.badgeAwarded).toBe('BADGE_STRUCTURE_MASTER');

    const g2: EduGameConfig = {
      ...base,
      gameCode: 'data_spotter',
      title: '数据找茬',
      badgeCode: 'BADGE_DATA_EAGLE',
      config: { issueIds: ['no_baseline', 'vague_growth', 'mixed_team_credit'] },
    };
    const res2 = evaluateGamePlay(
      g2,
      { foundIds: ['no_baseline', 'vague_growth', 'mixed_team_credit'] },
      1,
      40,
    );
    expect(res2.score).toBe(95);
    expect(res2.passed).toBe(true);

    const g3: EduGameConfig = {
      ...base,
      gameCode: 'challenge_60s',
      title: '60秒挑战',
      badgeCode: 'BADGE_60S_SPEAKER',
      config: { keywords: ['目标', '成果', '数据'], timeLimitSeconds: 60 },
    };
    const res3 = evaluateGamePlay(
      g3,
      { transcript: '本季度围绕核心目标交付3项重点成果，核心数据指标增长24%，超额达成既定规划。' },
      0,
      48,
    );
    expect(res3.passed).toBe(true);
    expect(res3.score).toBe(100);

    const g4: EduGameConfig = {
      ...base,
      gameCode: 'scenario_decision',
      title: '情景决策',
      badgeCode: 'BADGE_DECISION_PRO',
      config: { optimalChoices: { q1: 'A', q2: 'C' } },
    };
    const res4 = evaluateGamePlay(g4, { choices: { q1: 'A', q2: 'C' } }, 0, 35);
    expect(res4.passed).toBe(true);

    const g5: EduGameConfig = {
      ...base,
      gameCode: 'leader_followup',
      title: '领导连续追问',
      badgeCode: 'BADGE_PRESSURE_CHAMP',
      config: { minRounds: 3 },
    };
    const res5 = evaluateGamePlay(
      g5,
      {
        answers: [
          '我个人主导了核心模块重构，将接口耗时降低了35%，并沉淀了压测报告。',
          '该项目未达预期的核心原因是前期需求变更2次，改进措施是建立冻结评审机制。',
          '下阶段计划在6月底前完成自动化监控覆盖率100%，并由我承担第一责任人。',
        ],
      },
      0,
      90,
    );
    expect(res5.passed).toBe(true);
    expect(res5.badgeAwarded).toBe('BADGE_PRESSURE_CHAMP');
  });
});
