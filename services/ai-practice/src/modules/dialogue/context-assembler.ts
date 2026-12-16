import type { LlmMessage, LlmProvider } from '../../providers/llm/llm.interface.js';
import { buildRolePrompt } from '../role/role-engine.js';
import type { RoleProfile, RoleState } from '../role/role.types.js';
import { buildScenarioPrompt } from '../scenario/scenario-engine.js';
import type { ScenarioProfile } from '../scenario/scenario.types.js';

export interface ContextAssemblyInput {
  role: RoleProfile;
  scenario: ScenarioProfile;
  roleState?: RoleState;
  contextSummary?: string;
  history: LlmMessage[];
  maxRecentMessages?: number;
}

export function assembleDialogueMessages(input: ContextAssemblyInput): LlmMessage[] {
  const maxRecent = input.maxRecentMessages ?? 16;
  const recentHistory =
    input.history.length > maxRecent
      ? input.history.slice(input.history.length - maxRecent)
      : input.history;

  const systemParts = [
    buildRolePrompt(input.role, input.roleState),
    buildScenarioPrompt(input.scenario),
  ];

  if (input.contextSummary && input.contextSummary.trim() !== '') {
    systemParts.push(`【前序对话摘要】\n${input.contextSummary.trim()}`);
  }

  return [
    {
      role: 'system',
      content: systemParts.join('\n\n'),
    },
    ...recentHistory,
  ];
}

export async function compressHistoryIfNeeded(options: {
  history: LlmMessage[];
  existingSummary: string;
  provider: LlmProvider;
  maxMessagesBeforeCompress?: number;
  keepRecentCount?: number;
}): Promise<{ summary: string; retainedHistory: LlmMessage[]; compressed: boolean }> {
  const threshold = options.maxMessagesBeforeCompress ?? 20;
  const keepRecent = options.keepRecentCount ?? 12;

  if (options.history.length <= threshold) {
    return {
      summary: options.existingSummary,
      retainedHistory: options.history,
      compressed: false,
    };
  }

  const splitIndex = Math.max(0, options.history.length - keepRecent);
  const toCompress = options.history.slice(0, splitIndex);
  const retainedHistory = options.history.slice(splitIndex);

  const transcript = toCompress
    .map((m) => `${m.role === 'user' ? '学员' : 'AI角色'}: ${m.content}`)
    .join('\n');

  const prompt = [
    '请将以下对练对话压缩为客观、精炼的中文摘要（不超过 300 字），保留核心事实、双方态度变化与未解决的问题：',
    options.existingSummary ? `已有摘要：${options.existingSummary}` : '',
    `新增对话：\n${transcript}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const result = await options.provider.complete({
    messages: [
      {
        role: 'system',
        content: '你是对话上下文压缩助手，只输出精炼摘要，不添加多余评论。',
      },
      { role: 'user', content: prompt },
    ],
    temperature: 0.2,
    maxTokens: 500,
  });

  return {
    summary: result.content.trim(),
    retainedHistory,
    compressed: true,
  };
}
