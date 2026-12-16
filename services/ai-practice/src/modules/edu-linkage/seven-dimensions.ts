export interface SevenDimensionSpec {
  code:
    | 'logic'
    | 'achievements'
    | 'data_support'
    | 'problem_analysis'
    | 'live_qa'
    | 'communication'
    | 'planning';
  name: string;
  maxScore: number;
  recommendedModuleTitle: string;
  recommendedGameCode: string;
  improvementTip: string;
}

export const SEVEN_DIMENSIONS: readonly SevenDimensionSpec[] = [
  {
    code: 'logic',
    name: '汇报逻辑',
    maxScore: 15,
    recommendedModuleTitle: '模块2：述职结构',
    recommendedGameCode: 'structure_puzzle',
    improvementTip: '坚持结论先行、总分总结构，先讲核心目标与结果，再展开关键举措。',
  },
  {
    code: 'achievements',
    name: '工作成果',
    maxScore: 20,
    recommendedModuleTitle: '模块3：成果表达',
    recommendedGameCode: 'challenge_60s',
    improvementTip: '区分“工作动作”与“业务价值”，突出个人关键贡献与可复用成果。',
  },
  {
    code: 'data_support',
    name: '数据支撑',
    maxScore: 15,
    recommendedModuleTitle: '模块3：成果表达',
    recommendedGameCode: 'data_spotter',
    improvementTip: '避免“明显提升”“差不多”等空泛表述，给出基线值、目标值与实际达成率。',
  },
  {
    code: 'problem_analysis',
    name: '问题分析',
    maxScore: 15,
    recommendedModuleTitle: '模块4：问题复盘',
    recommendedGameCode: 'scenario_decision',
    improvementTip: '区分表面现象与根本原因，主动承担改进责任并给出可验证的纠偏动作。',
  },
  {
    code: 'live_qa',
    name: '现场应答',
    maxScore: 15,
    recommendedModuleTitle: '模块6：现场答辩',
    recommendedGameCode: 'leader_followup',
    improvementTip: '面对领导质疑先定性回应再补数据依据，不回避不确定问题，给出核实时间点。',
  },
  {
    code: 'communication',
    name: '表达沟通',
    maxScore: 10,
    recommendedModuleTitle: '模块5：表达沟通',
    recommendedGameCode: 'challenge_60s',
    improvementTip: '控制语速与停顿，单次回答聚焦核心观点，减少口头禅与重复赘述。',
  },
  {
    code: 'planning',
    name: '规划能力',
    maxScore: 10,
    recommendedModuleTitle: '模块7：未来规划',
    recommendedGameCode: 'scenario_decision',
    improvementTip: '下一阶段计划需包含可量化目标、里程碑排期、风险预案及明确资源需求。',
  },
] as const;

export interface DimensionScoreItem {
  code: SevenDimensionSpec['code'];
  name: string;
  score: number;
  maxScore: number;
  ratio: number;
}

export interface WeaknessRecommendation {
  dimensionCode: SevenDimensionSpec['code'];
  dimensionName: string;
  score: number;
  maxScore: number;
  recommendedModule: string;
  recommendedGameCode: string;
  suggestion: string;
}

export function classifyAbilityLevel(totalScore: number): string {
  if (totalScore >= 90) return '卓越（L5）';
  if (totalScore >= 80) return '优秀（L4）';
  if (totalScore >= 70) return '胜任（L3）';
  if (totalScore >= 60) return '达标（L2）';
  return '待提升（L1）';
}

export function normalizeSevenDimensions(rawScores: Record<string, number>): {
  dimensions: DimensionScoreItem[];
  totalScore: number;
  abilityLevel: string;
  weaknesses: WeaknessRecommendation[];
} {
  const dimensions: DimensionScoreItem[] = SEVEN_DIMENSIONS.map((spec) => {
    const raw = rawScores[spec.code] ?? rawScores[spec.name] ?? Math.round(spec.maxScore * 0.65);
    const clamped = Math.max(0, Math.min(spec.maxScore, Number(raw) || 0));
    return {
      code: spec.code,
      name: spec.name,
      score: Number(clamped.toFixed(1)),
      maxScore: spec.maxScore,
      ratio: Number((clamped / spec.maxScore).toFixed(3)),
    };
  });

  const totalScore = Number(dimensions.reduce((acc, d) => acc + d.score, 0).toFixed(1));

  const weaknesses: WeaknessRecommendation[] = dimensions
    .filter((d) => d.ratio < 0.75)
    .sort((a, b) => a.ratio - b.ratio)
    .slice(0, 3)
    .map((d) => {
      const spec = SEVEN_DIMENSIONS.find((s) => s.code === d.code)!;
      return {
        dimensionCode: d.code,
        dimensionName: d.name,
        score: d.score,
        maxScore: d.maxScore,
        recommendedModule: spec.recommendedModuleTitle,
        recommendedGameCode: spec.recommendedGameCode,
        suggestion: spec.improvementTip,
      };
    });

  return {
    dimensions,
    totalScore,
    abilityLevel: classifyAbilityLevel(totalScore),
    weaknesses,
  };
}

export function buildBeforeAfterComparison(
  before: DimensionScoreItem[] | null,
  after: DimensionScoreItem[],
): Array<{
  code: string;
  name: string;
  maxScore: number;
  beforeScore: number | null;
  afterScore: number;
  delta: number | null;
}> {
  const beforeMap = new Map((before ?? []).map((d) => [d.code, d.score]));
  return after.map((d) => {
    const prev = beforeMap.has(d.code) ? (beforeMap.get(d.code) ?? null) : null;
    return {
      code: d.code,
      name: d.name,
      maxScore: d.maxScore,
      beforeScore: prev,
      afterScore: d.score,
      delta: prev !== null ? Number((d.score - prev).toFixed(1)) : null,
    };
  });
}
