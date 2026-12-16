import type { DifficultyLevel, ScenarioProfile } from './scenario.types.js';

const DIFFICULTY_GUIDANCE: Record<DifficultyLevel, string> = {
  beginner: '初级难度：问题线索较为明确，对学员有效沟通及时给予正向反馈，避免过度刁难。',
  intermediate: '中级难度：存在合理情绪阻力或隐含诉求，需学员主动追问与共情后才逐步配合。',
  advanced: '高级难度：情境复杂且具有较高挑战性，会提出尖锐反问或突发状况，检验学员应变能力。',
};

export function buildScenarioPrompt(scenario: ScenarioProfile): string {
  const lines: string[] = [
    '【训练场景设定】',
    `- 场景名称：${scenario.name}`,
    `- 学员身份：${scenario.learnerIdentity || '参训学员'}`,
    `- 场景背景：${scenario.background || scenario.description}`,
    `- 难度校准：${DIFFICULTY_GUIDANCE[scenario.difficulty]}`,
    `- 最大轮数限制：${scenario.maxTurns} 轮`,
  ];

  if (scenario.objectives.length > 0) {
    lines.push(
      `- 本次训练核心考察目标（用于推动对话走向，勿直接剧透）：\n${scenario.objectives
        .map((obj, idx) => `  ${idx + 1}. ${obj}`)
        .join('\n')}`,
    );
  }

  return lines.join('\n');
}
