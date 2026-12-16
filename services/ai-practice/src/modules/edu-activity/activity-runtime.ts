import { z } from 'zod';
import type {
  ActivityCompletionEvaluation,
  ActivityCompletionRule,
  ActivityConfigValidationResult,
  ActivityHandler,
  ActivityProgressEvaluationInput,
  ActivityRuntimeDescriptor,
} from './activity.types.js';

export const completionRuleSchema = z.object({
  type: z.enum([
    'watch_percent',
    'read_complete',
    'min_score',
    'submit',
    'pass_game',
    'download_or_view',
    'practice_complete',
    'manual',
  ]),
  threshold: z.number().min(0).max(1000).optional(),
  requirePass: z.boolean().optional(),
  minSeconds: z.number().int().min(0).optional(),
});

const videoConfigSchema = z.object({
  videoUrl: z.string().min(1).default(''),
  posterUrl: z.string().default(''),
  durationSeconds: z.number().int().min(0).default(180),
  subtitles: z
    .array(
      z.object({
        lang: z.string().default('zh-CN'),
        label: z.string().default('中文字幕'),
        url: z.string().optional(),
        cues: z
          .array(
            z.object({
              startSeconds: z.number().min(0),
              endSeconds: z.number().min(0),
              text: z.string(),
            }),
          )
          .optional(),
      }),
    )
    .default([]),
  keyPoints: z
    .array(
      z.object({
        timeSeconds: z.number().int().min(0),
        title: z.string().min(1),
        summary: z.string().default(''),
      }),
    )
    .default([]),
  allowSeek: z.boolean().default(true),
  minWatchPercent: z.number().min(1).max(100).default(80),
});

const articleConfigSchema = z.object({
  format: z.enum(['markdown', 'html']).default('markdown'),
  content: z.string().min(1),
  estimatedReadSeconds: z.number().int().min(10).default(120),
  keyTakeaways: z.array(z.string()).default([]),
  attachments: z
    .array(
      z.object({
        name: z.string(),
        url: z.string(),
      }),
    )
    .default([]),
});

const quizConfigSchema = z.object({
  bankId: z.number().int().min(0).optional(),
  questionIds: z.array(z.number().int().positive()).default([]),
  inlineQuestions: z.array(z.record(z.unknown())).default([]),
  passScore: z.number().min(0).max(1000).default(60),
  timeLimitSeconds: z.number().int().min(0).default(600),
  allowRetry: z.boolean().default(true),
  showExplanation: z.boolean().default(true),
});

const interactiveConfigSchema = z.object({
  exerciseType: z
    .enum([
      'single_choice',
      'multiple_choice',
      'true_false',
      'fill_blank',
      'drag_sort',
      'matching',
      'text_rewrite',
    ])
    .default('single_choice'),
  questionId: z.number().int().min(0).optional(),
  prompt: z.string().default(''),
  items: z.array(z.record(z.unknown())).default([]),
  passScore: z.number().min(0).max(1000).default(60),
  aiAssistEnabled: z.boolean().default(false),
});

const gameConfigSchema = z.object({
  gameCode: z.string().min(1),
  gameId: z.number().int().min(0).optional(),
  levelNo: z.number().int().min(1).default(1),
  timeLimitSeconds: z.number().int().min(0).default(120),
  passScore: z.number().min(0).max(1000).default(60),
  pointsReward: z.number().int().min(0).default(50),
  badgeCode: z.string().optional(),
  hints: z.array(z.string()).default([]),
  payload: z.record(z.unknown()).default({}),
});

const materialConfigSchema = z.object({
  materialId: z.number().int().min(0).optional(),
  fileType: z.enum(['video', 'audio', 'image', 'pdf', 'ppt', 'doc']).default('pdf'),
  fileName: z.string().min(1).default('学习资料'),
  fileUrl: z.string().min(1).default(''),
  previewUrl: z.string().default(''),
  allowDownload: z.boolean().default(true),
  allowOnlineEdit: z.boolean().default(false),
  injectableToPortfolio: z.boolean().default(false),
  portfolioSection: z.string().optional(),
});

const assignmentConfigSchema = z.object({
  assignmentId: z.number().int().min(0).optional(),
  assignmentType: z.enum(['text', 'file', 'voice', 'mixed']).default('text'),
  prompt: z.string().min(1),
  rubric: z.array(z.string()).default([]),
  portfolioSection: z.string().optional(),
  aiGradingEnabled: z.boolean().default(true),
  maxScore: z.number().min(1).max(1000).default(100),
  passScore: z.number().min(0).max(1000).default(60),
});

const assessmentConfigSchema = z.object({
  assessmentId: z.number().int().min(0).optional(),
  stage: z
    .enum(['entry_diagnostic', 'chapter_quiz', 'stage_exam', 'final_exam'])
    .default('chapter_quiz'),
  passScore: z.number().min(0).max(1000).default(60),
  timeLimitSeconds: z.number().int().min(0).default(1800),
  useSevenDimensions: z.boolean().default(true),
});

const aiPracticeConfigSchema = z.object({
  sceneCode: z.string().min(1).default('SC-REPORT-001'),
  mode: z.enum(['text', 'voice']).default('text'),
  roleCode: z.string().default('direct_manager'),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  trainingType: z.string().default('年度述职'),
  minTurns: z.number().int().min(1).default(3),
  injectPortfolio: z.boolean().default(true),
  portfolioSections: z.array(z.string()).default([]),
});

const videoPracticeConfigSchema = z.object({
  sceneCode: z.string().min(1).default('SC-REPORT-001'),
  roleCode: z.string().default('dept_head'),
  avatarId: z.string().default('avatar_leader_male_01'),
  voiceId: z.string().default('longxiaochun'),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  trainingType: z.string().default('年度述职'),
  minTurns: z.number().int().min(1).default(4),
  injectPortfolio: z.boolean().default(true),
  allowVoiceFallback: z.boolean().default(true),
});

function clampPercent(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

function createBuiltInHandlers(): ActivityHandler[] {
  return [
    {
      type: 'video',
      label: '视频讲解',
      category: 'content',
      description: '短视频教学，支持字幕、重点标记、断点续播与观看完成率判定',
      configSchema: videoConfigSchema,
      defaultCompletionRule: { type: 'watch_percent', threshold: 80 },
      evaluateCompletion(input, rule, config) {
        const threshold =
          rule.threshold ??
          (typeof config.minWatchPercent === 'number' ? config.minWatchPercent : 80);
        const duration = typeof config.durationSeconds === 'number' ? config.durationSeconds : 0;
        let pct = input.progressPercent ?? 0;
        if (pct === 0 && duration > 0 && typeof input.positionSeconds === 'number') {
          pct = (input.positionSeconds / duration) * 100;
        }
        const normalized = clampPercent(pct);
        const completed = Boolean(input.completedExplicitly) || normalized >= threshold;
        return {
          completed,
          progressPercent: completed ? 100 : normalized,
          reason: completed
            ? `视频观看进度达到 ${normalized}%（阈值 ${threshold}%）`
            : `当前观看进度 ${normalized}%，需达到 ${threshold}%`,
        };
      },
    },
    {
      type: 'article',
      label: '图文课程',
      category: 'content',
      description: '结构化图文阅读，支持要点提炼与阅读完成判定',
      configSchema: articleConfigSchema,
      defaultCompletionRule: { type: 'read_complete', threshold: 100, minSeconds: 10 },
      evaluateCompletion(input, rule) {
        const pct = clampPercent(input.progressPercent ?? (input.viewed ? 100 : 0));
        const minSec = rule.minSeconds ?? 0;
        const spent = input.spentSeconds ?? 0;
        const completed =
          Boolean(input.completedExplicitly) || (pct >= (rule.threshold ?? 90) && spent >= minSec);
        return {
          completed,
          progressPercent: completed ? 100 : pct,
          reason: completed ? '图文阅读已完成' : `已阅读 ${pct}%`,
        };
      },
    },
    {
      type: 'quiz',
      label: '知识测验',
      category: 'evaluation',
      description: '客观题测验与即时解析反馈',
      configSchema: quizConfigSchema,
      defaultCompletionRule: { type: 'min_score', threshold: 60, requirePass: true },
      evaluateCompletion(input, rule, config) {
        const threshold =
          rule.threshold ?? (typeof config.passScore === 'number' ? config.passScore : 60);
        const score = input.score ?? 0;
        const passed = input.passed ?? score >= threshold;
        const completed = Boolean(input.submitted) && (rule.requirePass === false || passed);
        return {
          completed,
          progressPercent: completed
            ? 100
            : input.submitted
              ? 80
              : clampPercent(input.progressPercent ?? 0),
          reason: completed
            ? `测验得分 ${score} 分，达到及格线 ${threshold} 分`
            : `测验得分 ${score} 分，未达到及格线 ${threshold} 分`,
        };
      },
    },
    {
      type: 'interactive',
      label: '互动练习',
      category: 'practice',
      description: '单选、多选、判断、填空、拖拽排序、内容匹配与文本改写互动练习',
      configSchema: interactiveConfigSchema,
      defaultCompletionRule: { type: 'min_score', threshold: 60, requirePass: false },
      evaluateCompletion(input, rule, config) {
        const threshold =
          rule.threshold ?? (typeof config.passScore === 'number' ? config.passScore : 60);
        const score = input.score ?? 0;
        const requirePass = rule.requirePass ?? false;
        const completed = Boolean(input.submitted) && (!requirePass || score >= threshold);
        return {
          completed,
          progressPercent: completed
            ? 100
            : input.submitted
              ? 70
              : clampPercent(input.progressPercent ?? 0),
          reason: completed ? `互动练习已提交（得分 ${score}）` : '尚未完成互动练习提交',
        };
      },
    },
    {
      type: 'game',
      label: '游戏闯关',
      category: 'gamification',
      description: '述职结构拼图、数据找茬、60秒挑战、情景决策、领导连续追问等游戏化关卡',
      configSchema: gameConfigSchema,
      defaultCompletionRule: { type: 'pass_game', threshold: 60, requirePass: true },
      evaluateCompletion(input, rule, config) {
        const threshold =
          rule.threshold ?? (typeof config.passScore === 'number' ? config.passScore : 60);
        const score = input.score ?? 0;
        const passed = input.passed ?? score >= threshold;
        const completed = Boolean(input.submitted) && passed;
        return {
          completed,
          progressPercent: completed
            ? 100
            : clampPercent(input.progressPercent ?? (input.submitted ? 60 : 0)),
          reason: completed
            ? `游戏关卡已通关（得分 ${score}）`
            : `当前得分 ${score}，未达到通关分数 ${threshold}`,
        };
      },
    },
    {
      type: 'material',
      label: '学习素材',
      category: 'content',
      description: '模板、范文、PPT、PDF、音频与文档素材预览下载',
      configSchema: materialConfigSchema,
      defaultCompletionRule: { type: 'download_or_view' },
      evaluateCompletion(input) {
        const completed =
          Boolean(input.completedExplicitly) ||
          Boolean(input.viewed) ||
          Boolean(input.downloaded) ||
          (input.progressPercent ?? 0) >= 100;
        return {
          completed,
          progressPercent: completed ? 100 : clampPercent(input.progressPercent ?? 0),
          reason: completed ? '学习素材已查看或下载' : '请查看或下载学习素材',
        };
      },
    },
    {
      type: 'assignment',
      label: '学习作业',
      category: 'practice',
      description: '支持文本、文件、语音作业提交与 AI/人工批改，可沉淀至个人学习档案',
      configSchema: assignmentConfigSchema,
      defaultCompletionRule: { type: 'submit' },
      evaluateCompletion(input, rule) {
        const threshold = rule.threshold ?? 0;
        const score = input.score ?? 0;
        const requirePass = rule.requirePass ?? false;
        const completed = Boolean(input.submitted) && (!requirePass || score >= threshold);
        return {
          completed,
          progressPercent: completed ? 100 : input.submitted ? 80 : 0,
          reason: completed ? '学习作业已提交并满足完成条件' : '请提交学习作业',
        };
      },
    },
    {
      type: 'assessment',
      label: '综合测评',
      category: 'evaluation',
      description: '入营诊断、章节测验、阶段测评与结课测评',
      configSchema: assessmentConfigSchema,
      defaultCompletionRule: { type: 'min_score', threshold: 60, requirePass: false },
      evaluateCompletion(input, rule, config) {
        const threshold =
          rule.threshold ?? (typeof config.passScore === 'number' ? config.passScore : 60);
        const score = input.score ?? 0;
        const requirePass = rule.requirePass ?? false;
        const completed = Boolean(input.submitted) && (!requirePass || score >= threshold);
        return {
          completed,
          progressPercent: completed ? 100 : input.submitted ? 85 : 0,
          reason: completed ? `测评已完成（得分 ${score}）` : '请完成测评交卷',
        };
      },
    },
    {
      type: 'ai_practice',
      label: 'AI 对练',
      category: 'ai',
      description: '联动 V1.0/V2.0 文字或语音 AI 对练，自动注入个人述职档案并回写七维评分',
      configSchema: aiPracticeConfigSchema,
      defaultCompletionRule: { type: 'practice_complete', threshold: 3 },
      evaluateCompletion(input, rule, config) {
        const minTurns =
          rule.threshold ?? (typeof config.minTurns === 'number' ? config.minTurns : 3);
        const turns = input.practiceTurns ?? 0;
        const completed =
          Boolean(input.completedExplicitly) || (Boolean(input.submitted) && turns >= minTurns);
        return {
          completed,
          progressPercent: completed
            ? 100
            : clampPercent(minTurns > 0 ? (turns / minTurns) * 100 : (input.progressPercent ?? 0)),
          reason: completed
            ? `AI 对练已完成（共 ${turns} 轮）`
            : `当前对练 ${turns}/${minTurns} 轮`,
        };
      },
    },
    {
      type: 'video_practice',
      label: '数字人视频对练',
      category: 'ai',
      description: '联动 LiveKit + Avatar Engine 实时数字人视频对练，支持打断与语音平滑降级',
      configSchema: videoPracticeConfigSchema,
      defaultCompletionRule: { type: 'practice_complete', threshold: 4 },
      evaluateCompletion(input, rule, config) {
        const minTurns =
          rule.threshold ?? (typeof config.minTurns === 'number' ? config.minTurns : 4);
        const turns = input.practiceTurns ?? 0;
        const completed =
          Boolean(input.completedExplicitly) || (Boolean(input.submitted) && turns >= minTurns);
        return {
          completed,
          progressPercent: completed
            ? 100
            : clampPercent(minTurns > 0 ? (turns / minTurns) * 100 : (input.progressPercent ?? 0)),
          reason: completed
            ? `数字人视频对练已完成（共 ${turns} 轮）`
            : `当前对练 ${turns}/${minTurns} 轮`,
        };
      },
    },
  ];
}

export class ActivityRuntimeRegistry {
  private readonly handlers = new Map<string, ActivityHandler>();

  constructor() {
    for (const handler of createBuiltInHandlers()) {
      this.register(handler);
    }
  }

  public register(handler: ActivityHandler): void {
    this.handlers.set(handler.type, handler);
  }

  public has(activityType: string): boolean {
    return this.handlers.has(activityType);
  }

  public listTypes(): ActivityRuntimeDescriptor[] {
    return Array.from(this.handlers.values()).map((h) => ({
      type: h.type,
      label: h.label,
      category: h.category,
      degraded: false,
      defaultCompletionRule: h.defaultCompletionRule,
    }));
  }

  public getDescriptor(activityType: string): ActivityRuntimeDescriptor {
    const handler = this.handlers.get(activityType);
    if (!handler) {
      return {
        type: activityType,
        label: `未知活动 (${activityType})`,
        category: 'fallback',
        degraded: true,
        fallbackMessage: `当前客户端或服务端尚未注册活动类型「${activityType}」，已安全降级为通用说明视图，可手动标记完成。`,
        defaultCompletionRule: { type: 'manual' },
      };
    }
    return {
      type: handler.type,
      label: handler.label,
      category: handler.category,
      degraded: false,
      defaultCompletionRule: handler.defaultCompletionRule,
    };
  }

  public validateConfig(
    activityType: string,
    rawConfig: Record<string, unknown>,
  ): ActivityConfigValidationResult {
    const handler = this.handlers.get(activityType);
    if (!handler) {
      return {
        valid: true,
        degraded: true,
        normalizedConfig: rawConfig ?? {},
        errors: [],
        warning: `未知活动类型「${activityType}」，已跳过专属 Schema 校验并安全降级保存`,
      };
    }

    const parsed = handler.configSchema.safeParse(rawConfig ?? {});
    if (!parsed.success) {
      return {
        valid: false,
        degraded: false,
        normalizedConfig: rawConfig ?? {},
        errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'config'}: ${i.message}`),
      };
    }

    return {
      valid: true,
      degraded: false,
      normalizedConfig: parsed.data as Record<string, unknown>,
      errors: [],
    };
  }

  public resolveCompletionRule(
    activityType: string,
    rule?: Partial<ActivityCompletionRule> | null,
  ): ActivityCompletionRule {
    const descriptor = this.getDescriptor(activityType);
    if (!rule || !rule.type) {
      return descriptor.defaultCompletionRule;
    }
    const parsed = completionRuleSchema.safeParse(rule);
    return parsed.success ? parsed.data : descriptor.defaultCompletionRule;
  }

  public evaluateCompletion(
    activityType: string,
    input: ActivityProgressEvaluationInput,
    rule: ActivityCompletionRule,
    config: Record<string, unknown>,
  ): ActivityCompletionEvaluation {
    const handler = this.handlers.get(activityType);
    if (!handler) {
      const completed = Boolean(input.completedExplicitly) || (input.progressPercent ?? 0) >= 100;
      return {
        completed,
        progressPercent: completed ? 100 : clampPercent(input.progressPercent ?? 0),
        reason: completed
          ? `降级活动（${activityType}）已手动确认完成`
          : `未知活动类型（${activityType}）处于安全降级模式`,
      };
    }
    return handler.evaluateCompletion(input, rule, config);
  }
}
