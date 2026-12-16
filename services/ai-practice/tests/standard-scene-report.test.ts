import { describe, expect, it } from 'vitest';
import type { SceneRepository } from '../src/modules/scenes/scene.repository.js';
import { SceneEngineService } from '../src/modules/scenes/scene.service.js';
import type {
  PracticeSceneTemplate,
  SceneReviewRecord,
} from '../src/modules/scenes/scene.types.js';

const SC_REPORT_001: PracticeSceneTemplate = {
  id: 1,
  tenantId: 0,
  sceneCode: 'SC-REPORT-001',
  sceneName: '述职汇报对练',
  category: '职场沟通 / 管理能力 / 汇报表达',
  description: '企业标准述职会议模拟',
  trainingObjectives: ['结构化述职', '量化成果', '问题复盘', '抗压应答'],
  aiRoleConfig: {
    roles: [
      {
        code: 'direct_manager',
        name: '直属领导',
        difficulty: 'beginner',
        focus: '工作执行、目标完成情况和实际贡献',
        speaking_style: '温和务实、善意引导',
        forbidden_behaviors: ['人格攻击'],
      },
      {
        code: 'dept_head',
        name: '部门负责人',
        difficulty: 'intermediate',
        focus: '业务成果、数据指标与个人贡献',
        speaking_style: '结果导向、追问数据依据',
        forbidden_behaviors: ['人格攻击'],
      },
      {
        code: 'review_panel',
        name: '评审领导小组',
        difficulty: 'advanced',
        focus: '战略价值、管理能力与未来规划',
        speaking_style: '严谨犀利、强压力追问',
        forbidden_behaviors: ['人格攻击'],
      },
    ],
  },
  difficultyConfig: {
    beginner: {
      label: '初级',
      role_code: 'direct_manager',
      follow_up_intensity: 'gentle',
      max_turns: 12,
      strictness: 'guided',
    },
    intermediate: {
      label: '中级',
      role_code: 'dept_head',
      follow_up_intensity: 'result_oriented',
      max_turns: 15,
      strictness: 'standard',
    },
    advanced: {
      label: '高级',
      role_code: 'review_panel',
      follow_up_intensity: 'high_pressure',
      max_turns: 18,
      strictness: 'strict',
    },
  },
  conversationStrategy: {
    training_types: ['日常述职', '季度述职', '年度述职', '项目述职', '管理述职', '岗位竞聘'],
    opening_prompt: '请开始你的述职汇报。先介绍目前的岗位职责，以及本阶段主要承担的工作任务。',
    stages: [
      { stage: 1, code: 'opening', name: '述职开场', goal: '明确岗位职责' },
      { stage: 2, code: 'achievements', name: '工作目标与成果', goal: '核实三大成果与数据' },
      { stage: 3, code: 'problems', name: '问题与不足', goal: '复盘原因与改进' },
      { stage: 4, code: 'pressure_probe', name: '领导压力追问', goal: '质疑空泛回答' },
      { stage: 5, code: 'next_plan', name: '下一阶段工作计划', goal: '目标与措施' },
      { stage: 6, code: 'closing', name: '结束与评价', goal: '生成七维报告' },
    ],
    vague_patterns: ['明显提升', '基本完成', '差不多', '还不错'],
    probe_rules: ['一次只提出一个主要问题', '对空泛回答追问具体数据或案例'],
  },
  evaluationRule: {
    rule_version: 1,
    total_score: 100,
    require_evidence: true,
    mark_missing_data: true,
    dimensions: [
      {
        code: 'report_logic',
        name: '汇报逻辑',
        weight: 15,
        criteria: '结构清晰',
        recommended_training: '结构化汇报表达训练',
      },
      {
        code: 'work_achievements',
        name: '工作成果',
        weight: 20,
        criteria: '成果具体',
        recommended_training: '工作成果表达训练',
      },
      {
        code: 'data_support',
        name: '数据支撑',
        weight: 15,
        criteria: '数据准确',
        recommended_training: '数据分析与汇报训练',
      },
      {
        code: 'problem_analysis',
        name: '问题分析',
        weight: 15,
        criteria: '复盘改进',
        recommended_training: '问题复盘训练',
      },
      {
        code: 'live_response',
        name: '现场应答',
        weight: 15,
        criteria: '应对追问',
        recommended_training: '领导追问应答训练',
      },
      {
        code: 'communication',
        name: '表达沟通',
        weight: 10,
        criteria: '专业流畅',
        recommended_training: '职场沟通表达训练',
      },
      {
        code: 'planning_ability',
        name: '规划能力',
        weight: 10,
        criteria: '措施落地',
        recommended_training: '管理能力和规划能力训练',
      },
    ],
    grades: [
      { min: 90, label: '优秀' },
      { min: 80, label: '良好' },
      { min: 70, label: '合格' },
      { min: 60, label: '待提升' },
      { min: 0, label: '需要加强训练' },
    ],
  },
  interactionModes: ['text', 'voice'],
  durationConfig: { recommended_minutes: 15, min_minutes: 5, max_minutes: 30 },
  status: 'ACTIVE',
  version: 1,
};

class InMemorySceneRepo implements SceneRepository {
  public async listScenes(): Promise<PracticeSceneTemplate[]> {
    return [SC_REPORT_001];
  }
  public async findSceneByCode(
    _tenantId: number,
    code: string,
  ): Promise<PracticeSceneTemplate | null> {
    return code === 'SC-REPORT-001' ? SC_REPORT_001 : null;
  }
  public async upsertScene(): Promise<PracticeSceneTemplate> {
    return SC_REPORT_001;
  }
  public async createHumanReview(input: {
    tenantId: number;
    sessionNo: string;
    sceneCode: string;
    reviewerId: number;
    adjustedScore: number | null;
    reviewComment: string;
    rescoreRequested: boolean;
  }): Promise<SceneReviewRecord> {
    return { id: 1, ...input };
  }
}

describe('V2.0 Standard Scene SC-REPORT-001 — 述职对练', () => {
  const service = new SceneEngineService(new InMemorySceneRepo());

  it('produces distinct role & follow-up strategies across beginner, intermediate, and advanced difficulties', async () => {
    const vagueHistory = [
      { messageId: 'm1', speaker: 'assistant' as const, content: '请介绍本阶段工作成果。' },
      {
        messageId: 'm2',
        speaker: 'user' as const,
        content: '本季度团队效率明显提升，任务基本完成。',
      },
    ];

    const beg = await service.buildDynamicTurnPlan({
      tenantId: 1,
      sceneCode: 'SC-REPORT-001',
      difficulty: 'beginner',
      trainingType: '季度述职',
      history: vagueHistory,
    });
    const mid = await service.buildDynamicTurnPlan({
      tenantId: 1,
      sceneCode: 'SC-REPORT-001',
      difficulty: 'intermediate',
      trainingType: '季度述职',
      history: vagueHistory,
    });
    const adv = await service.buildDynamicTurnPlan({
      tenantId: 1,
      sceneCode: 'SC-REPORT-001',
      difficulty: 'advanced',
      trainingType: '年度述职',
      history: vagueHistory,
    });

    expect(beg.role.code).toBe('direct_manager');
    expect(mid.role.code).toBe('dept_head');
    expect(adv.role.code).toBe('review_panel');
    expect(mid.vagueAnswerDetected).toBe(true);
    expect(mid.matchedVagueTerms).toContain('明显提升');
    expect(beg.suggestedFollowUpFocus).toContain('温和提示');
    expect(mid.suggestedFollowUpFocus).toContain('结果导向');
    expect(adv.suggestedFollowUpFocus).toContain('高压质疑');
  });

  it('generates 7-dimension evidence-grounded evaluation, marks missing data, and produces Q&A review', async () => {
    // 1. 缺少数据支撑的空泛回答：必须标记数据缺失并推荐「数据分析与汇报训练」
    const weakReport = await service.evaluateTranscript({
      tenantId: 1,
      sceneCode: 'SC-REPORT-001',
      difficulty: 'intermediate',
      transcript: [
        { messageId: 'q1', speaker: 'assistant', content: '本阶段核心成果是什么？' },
        { messageId: 'u1', speaker: 'user', content: '工作有明显提升，整体还不错。' },
      ],
    });
    expect(weakReport.dimensions).toHaveLength(7);
    const dataDim = weakReport.dimensions.find((d) => d.dimensionCode === 'data_support');
    expect(dataDim?.evidenceMissing).toBe(true);
    expect(weakReport.recommendedTraining).toContain('数据分析与汇报训练');
    expect(weakReport.qaReview).toHaveLength(1);
    expect(weakReport.qaReview[0]?.learnerMessageId).toBe('u1');

    // 2. 结构清晰 + 量化数据 + 个人贡献 + 复盘 + 规划的高质量述职
    const strongReport = await service.evaluateTranscript({
      tenantId: 1,
      sceneCode: 'SC-REPORT-001',
      difficulty: 'beginner',
      transcript: [
        { messageId: 'q1', speaker: 'assistant', content: '请介绍你的岗位职责与成果。' },
        {
          messageId: 'u1',
          speaker: 'user',
          content:
            '第一，我负责教研交付；第二，我主导完成 3 个重点课程上线，学员完课率提升 28%，续费率达到 92%。',
        },
        { messageId: 'q2', speaker: 'assistant', content: '有哪些不足和下阶段计划？' },
        {
          messageId: 'u2',
          speaker: 'user',
          content:
            '复盘不足：跨部门需求评审偏慢导致 1 个项目延期 5 天，原因是前期排期风险预估不足。下一阶段计划在 2 周内建立周度里程碑评审机制，目标将交付准时率提升至 98%。',
        },
      ],
    });
    expect(strongReport.totalScore).toBeGreaterThanOrEqual(85);
    expect(['优秀', '良好']).toContain(strongReport.grade);
    expect(
      strongReport.dimensions.find((d) => d.dimensionCode === 'data_support')?.evidence[0]
        ?.messageId,
    ).toBe('u1');
  });
});
