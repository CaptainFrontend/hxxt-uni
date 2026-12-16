import { AppError, ErrorCode } from '../../common/errors.js';
import type { SceneRepository, UpsertSceneInput } from './scene.repository.js';
import type {
  DynamicTurnPlan,
  PracticeSceneTemplate,
  SceneDifficulty,
  SceneDimensionScore,
  SceneEvaluationReport,
  SceneQaReviewItem,
  SceneReviewRecord,
  TranscriptMessageInput,
} from './scene.types.js';

const NUMBER_OR_METRIC_REGEX = /\d+(\.\d+)?(%|万|千|百|个|项|次|小时|天|元|分|倍|人)?/;
const STRUCTURE_MARKERS = [
  '第一',
  '第二',
  '第三',
  '首先',
  '其次',
  '最后',
  '1.',
  '2.',
  '一、',
  '二、',
];
const PROBLEM_MARKERS = [
  '问题',
  '不足',
  '未达预期',
  '风险',
  '原因',
  '反思',
  '复盘',
  '改进',
  '调整',
];
const PLAN_MARKERS = [
  '下一阶段',
  '下季度',
  '明年',
  '计划',
  '措施',
  '排期',
  '目标',
  '时间表',
  '落地',
];
const CONTRIBUTION_MARKERS = ['我负责', '我主导', '个人承担', '我牵头', '我推动', '由我'];

function resolveGrade(totalScore: number, grades: Array<{ min: number; label: string }>): string {
  const sorted = [...grades].sort((a, b) => b.min - a.min);
  for (const g of sorted) {
    if (totalScore >= g.min) {
      return g.label;
    }
  }
  return '需要加强训练';
}

export class SceneEngineService {
  public constructor(private readonly repo: SceneRepository) {}

  public async listScenes(tenantId: number): Promise<PracticeSceneTemplate[]> {
    return this.repo.listScenes(tenantId);
  }

  public async getSceneByCode(tenantId: number, sceneCode: string): Promise<PracticeSceneTemplate> {
    const scene = await this.repo.findSceneByCode(tenantId, sceneCode);
    if (!scene) {
      throw new AppError(`未找到训练场景配置: ${sceneCode}`, ErrorCode.NOT_FOUND, 404);
    }
    return scene;
  }

  public async upsertScene(input: UpsertSceneInput): Promise<PracticeSceneTemplate> {
    const totalWeight = input.evaluationRule.dimensions.reduce((sum, d) => sum + d.weight, 0);
    if (totalWeight !== input.evaluationRule.total_score) {
      throw new AppError(
        `评分维度权重之和 (${totalWeight}) 必须等于总分 (${input.evaluationRule.total_score})`,
        ErrorCode.BAD_REQUEST,
        400,
      );
    }
    return this.repo.upsertScene(input);
  }

  public async buildDynamicTurnPlan(input: {
    tenantId: number;
    sceneCode: string;
    difficulty: SceneDifficulty;
    trainingType?: string;
    history: TranscriptMessageInput[];
  }): Promise<DynamicTurnPlan> {
    const scene = await this.getSceneByCode(input.tenantId, input.sceneCode);
    const diffRule = scene.difficultyConfig[input.difficulty];
    if (!diffRule) {
      throw new AppError(`不支持的难度等级: ${input.difficulty}`, ErrorCode.BAD_REQUEST, 400);
    }

    const role =
      scene.aiRoleConfig.roles.find((r) => r.code === diffRule.role_code) ??
      scene.aiRoleConfig.roles[0];
    if (!role) {
      throw new AppError('场景未配置有效的 AI 角色', ErrorCode.INTERNAL_ERROR, 500);
    }

    const trainingType =
      input.trainingType && scene.conversationStrategy.training_types.includes(input.trainingType)
        ? input.trainingType
        : (scene.conversationStrategy.training_types[0] ?? '标准训练');

    const learnerMessages = input.history.filter((m) => m.speaker === 'user');
    const turnCount = learnerMessages.length;
    const stages = scene.conversationStrategy.stages;
    const stageIdx = Math.min(Math.floor(turnCount / 2), Math.max(0, stages.length - 1));
    const currentStage = stages[stageIdx] ?? {
      stage: 1,
      code: 'opening',
      name: '开场',
      goal: '了解基本情况',
    };

    const latestLearner = learnerMessages[learnerMessages.length - 1]?.content ?? '';
    const matchedVagueTerms = scene.conversationStrategy.vague_patterns.filter((term) =>
      latestLearner.includes(term),
    );
    const missingQuantifiedData =
      latestLearner.length > 0 && !NUMBER_OR_METRIC_REGEX.test(latestLearner);
    const vagueAnswerDetected =
      matchedVagueTerms.length > 0 ||
      (turnCount >= 1 && missingQuantifiedData && latestLearner.length < 40);

    const shouldClose = turnCount >= diffRule.max_turns || currentStage.code === 'closing';

    let suggestedFollowUpFocus = `围绕阶段「${currentStage.name}」（目标：${currentStage.goal}）提出一个聚焦问题。`;
    if (shouldClose) {
      suggestedFollowUpFocus = '总结本次述职，宣布对练结束，并提示学员查看七维评分评估报告。';
    } else if (vagueAnswerDetected) {
      if (input.difficulty === 'beginner') {
        suggestedFollowUpFocus = `温和提示学员补充具体数字或案例（检测到模糊表达：${matchedVagueTerms.join('、') || '缺少量化数据'}）。`;
      } else if (input.difficulty === 'intermediate') {
        suggestedFollowUpFocus = `结果导向追问：要求学员对「${matchedVagueTerms[0] ?? '刚才的成果'}」给出具体量化指标与个人关键贡献。`;
      } else {
        suggestedFollowUpFocus = `高压质疑追问：直接指出表达空泛或缺少数据支撑（${matchedVagueTerms.join('、') || '无量化数据'}），追问目标差距、个人不可替代贡献或资源缩减时的兜底方案。`;
      }
    }

    const systemPrompt = [
      `你正在执行汇贤学堂标准训练场景【${scene.sceneName} / ${scene.sceneCode} v${scene.version}】。`,
      `当前训练类型：${trainingType}；难度：${diffRule.label}（强度：${diffRule.follow_up_intensity}）。`,
      `你的扮演角色：${role.name}。关注重点：${role.focus}。语言风格：${role.speaking_style}。`,
      `当前对话阶段：第 ${currentStage.stage} 阶段「${currentStage.name}」— ${currentStage.goal}。`,
      `对话约束：${scene.conversationStrategy.probe_rules.join('；')}。`,
      `本轮追问指令：${suggestedFollowUpFocus}`,
      `严禁行为：${(role.forbidden_behaviors ?? []).join('、') || '人格攻击'}。`,
    ].join('\n');

    return {
      sceneCode: scene.sceneCode,
      sceneVersion: scene.version,
      difficulty: input.difficulty,
      trainingType,
      role,
      currentStage,
      turnCount,
      maxTurns: diffRule.max_turns,
      shouldClose,
      vagueAnswerDetected,
      matchedVagueTerms,
      missingQuantifiedData,
      systemPrompt,
      suggestedFollowUpFocus,
    };
  }

  public async evaluateTranscript(input: {
    tenantId: number;
    sceneCode: string;
    difficulty: SceneDifficulty;
    transcript: TranscriptMessageInput[];
  }): Promise<SceneEvaluationReport> {
    const scene = await this.getSceneByCode(input.tenantId, input.sceneCode);
    const learnerMsgs = input.transcript.filter((m) => m.speaker === 'user');
    if (learnerMsgs.length === 0) {
      throw new AppError('缺少学员发言记录，无法生成评分报告', ErrorCode.BAD_REQUEST, 400);
    }

    const strictPenalty =
      input.difficulty === 'advanced' ? 6 : input.difficulty === 'intermediate' ? 3 : 0;
    const allText = learnerMsgs.map((m) => m.content).join('\n');
    const vaguePatterns = scene.conversationStrategy.vague_patterns;

    const findEvidence = (predicate: (msg: TranscriptMessageInput) => boolean) =>
      learnerMsgs
        .filter(predicate)
        .slice(0, 2)
        .map((m) => ({ messageId: m.messageId, quote: m.content.slice(0, 120) }));

    const dimensions: SceneDimensionScore[] = scene.evaluationRule.dimensions.map((dim) => {
      let rawScore = 68;
      let evidence = findEvidence((m) => m.content.length >= 15);
      let evidenceMissing = false;
      let reason = '';

      if (dim.code === 'report_logic') {
        const structured = findEvidence((m) =>
          STRUCTURE_MARKERS.some((k) => m.content.includes(k)),
        );
        if (structured.length > 0) {
          rawScore = 88;
          evidence = structured;
          reason = '汇报具备清晰的结构化层次与分点表达。';
        } else {
          rawScore = 72;
          reason = '回答基本连贯，但缺少明确的分点结构词（如第一/第二/核心结论前置）。';
        }
      } else if (dim.code === 'work_achievements') {
        const contrib = findEvidence((m) =>
          CONTRIBUTION_MARKERS.some((k) => m.content.includes(k)),
        );
        if (contrib.length > 0) {
          rawScore = 88;
          evidence = contrib;
          reason = '能够明确说明工作成果并区分个人承担的关键贡献。';
        } else {
          rawScore = 70;
          reason = '提及了工作内容，但个人核心贡献与团队成果的边界不够清晰。';
        }
      } else if (dim.code === 'data_support') {
        const dataMsgs = findEvidence((m) => NUMBER_OR_METRIC_REGEX.test(m.content));
        if (dataMsgs.length > 0) {
          rawScore = 90;
          evidence = dataMsgs;
          reason = '提供了具体量化指标或数据对比作为成果支撑。';
        } else {
          rawScore = 52;
          evidence = [];
          evidenceMissing = true;
          reason = '【数据缺失】全篇述职缺少量化数据与指标依据，未自行推测补全。';
        }
      } else if (dim.code === 'problem_analysis') {
        const probMsgs = findEvidence((m) => PROBLEM_MARKERS.some((k) => m.content.includes(k)));
        if (probMsgs.length > 0) {
          rawScore = 86;
          evidence = probMsgs;
          reason = '能够正视阶段不足并分析原因、提出改进方向。';
        } else {
          rawScore = 60;
          evidence = [];
          evidenceMissing = true;
          reason = '【证据不足】缺少对未达预期问题及自身原因的客观复盘。';
        }
      } else if (dim.code === 'live_response') {
        const hasVague = vaguePatterns.some((v) => allText.includes(v));
        rawScore = hasVague ? 70 : 86;
        reason = hasVague
          ? '面对追问存在空泛表述，需直接以事实和数据正面回应。'
          : '面对领导追问回应直接、逻辑稳定。';
      } else if (dim.code === 'planning_ability') {
        const planMsgs = findEvidence((m) => PLAN_MARKERS.some((k) => m.content.includes(k)));
        if (planMsgs.length > 0) {
          rawScore = 86;
          evidence = planMsgs;
          reason = '给出了下一阶段工作目标及落地动作。';
        } else {
          rawScore = 58;
          evidence = [];
          evidenceMissing = true;
          reason = '【证据不足】尚未清晰呈现下一阶段可执行的量化目标与排期。';
        }
      } else {
        rawScore = allText.length >= 120 ? 86 : 74;
        reason =
          allText.length >= 120 ? '语言专业流畅，信息量充足。' : '表达偏简略，建议展开关键论据。';
      }

      const finalDimScore = Math.max(0, Math.min(100, rawScore - strictPenalty));
      const weightedScore = Number(((finalDimScore * dim.weight) / 100).toFixed(2));
      return {
        dimensionCode: dim.code,
        dimensionName: dim.name,
        weight: dim.weight,
        score: finalDimScore,
        weightedScore,
        reason,
        evidenceMissing,
        evidence,
        suggestion:
          finalDimScore >= 80
            ? `保持「${dim.name}」优势，可进一步在高压力场景中锤炼。`
            : `建议重点加强「${dim.name}」：${dim.criteria}，并开展「${dim.recommended_training}」。`,
      };
    });

    const totalScore = Number(dimensions.reduce((acc, d) => acc + d.weightedScore, 0).toFixed(2));
    const grade = resolveGrade(totalScore, scene.evaluationRule.grades);

    // 关键问答复盘（将 AI 提问与学员紧邻回答配对）
    const qaReview: SceneQaReviewItem[] = [];
    for (let i = 0; i < input.transcript.length - 1; i += 1) {
      const q = input.transcript[i];
      const a = input.transcript[i + 1];
      if (q?.speaker === 'assistant' && a?.speaker === 'user') {
        const hasNum = NUMBER_OR_METRIC_REGEX.test(a.content);
        const vagueHit = vaguePatterns.find((p) => a.content.includes(p));
        qaReview.push({
          aiQuestion: q.content,
          learnerAnswer: a.content,
          learnerMessageId: a.messageId,
          issue: vagueHit
            ? `包含空泛表述「${vagueHit}」${hasNum ? '' : '且缺少数据支撑'}`
            : hasNum
              ? '回答具备数据支撑，表现良好'
              : '缺少量化数据或具体案例佐证',
          comment: hasNum
            ? '回应紧扣问题并提供了事实依据。'
            : '建议按“结论 + 量化指标 + 个人关键动作”结构作答。',
          suggestedApproach:
            '先直接回应核心结论，再用 1-2 个关键数据证明个人贡献，最后说明风险应对。',
        });
      }
    }

    const strengths = dimensions
      .filter((d) => d.score >= 80)
      .map((d) => `${d.dimensionName}表现突出（${d.score}分）：${d.reason}`);
    const weaknesses = dimensions
      .filter((d) => d.score < 75)
      .map((d) => `${d.dimensionName}待提升（${d.score}分）：${d.reason}`);
    const suggestions = dimensions.filter((d) => d.score < 80).map((d) => d.suggestion);
    const recommendedTraining = Array.from(
      new Set(
        scene.evaluationRule.dimensions
          .filter((cfg) => {
            const scored = dimensions.find((d) => d.dimensionCode === cfg.code);
            return scored ? scored.score < 80 : false;
          })
          .map((cfg) => cfg.recommended_training),
      ),
    );

    return {
      sceneCode: scene.sceneCode,
      sceneName: scene.sceneName,
      ruleVersion: scene.evaluationRule.rule_version,
      difficulty: input.difficulty,
      totalScore,
      grade,
      summary: `本次「${scene.sceneName}」（${scene.difficultyConfig[input.difficulty].label}）综合得分 ${totalScore} 分（${grade}），共完成 ${learnerMsgs.length} 轮有效作答。`,
      dimensions,
      strengths,
      weaknesses,
      qaReview,
      suggestions,
      recommendedTraining,
    };
  }

  public async submitHumanReview(input: {
    tenantId: number;
    sessionNo: string;
    sceneCode: string;
    reviewerId: number;
    adjustedScore?: number | null;
    reviewComment: string;
    rescoreRequested?: boolean;
  }): Promise<SceneReviewRecord> {
    return this.repo.createHumanReview({
      tenantId: input.tenantId,
      sessionNo: input.sessionNo,
      sceneCode: input.sceneCode,
      reviewerId: input.reviewerId,
      adjustedScore: input.adjustedScore ?? null,
      reviewComment: input.reviewComment,
      rescoreRequested: Boolean(input.rescoreRequested),
    });
  }
}
