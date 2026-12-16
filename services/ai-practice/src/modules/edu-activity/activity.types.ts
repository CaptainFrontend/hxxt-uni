import type { z } from 'zod';

export const KNOWN_ACTIVITY_TYPES = [
  'video',
  'article',
  'quiz',
  'interactive',
  'game',
  'material',
  'assignment',
  'assessment',
  'ai_practice',
  'video_practice',
] as const;

export type KnownActivityType = (typeof KNOWN_ACTIVITY_TYPES)[number];
export type ActivityType = KnownActivityType | (string & {});

export type CompletionRuleType =
  | 'watch_percent'
  | 'read_complete'
  | 'min_score'
  | 'submit'
  | 'pass_game'
  | 'download_or_view'
  | 'practice_complete'
  | 'manual';

export interface ActivityCompletionRule {
  type: CompletionRuleType;
  threshold?: number;
  requirePass?: boolean;
  minSeconds?: number;
}

export interface ActivityProgressEvaluationInput {
  progressPercent?: number;
  positionSeconds?: number;
  spentSeconds?: number;
  score?: number | null;
  maxScore?: number | null;
  passed?: boolean;
  submitted?: boolean;
  viewed?: boolean;
  downloaded?: boolean;
  completedExplicitly?: boolean;
  practiceTurns?: number;
}

export interface ActivityCompletionEvaluation {
  completed: boolean;
  progressPercent: number;
  reason: string;
}

export interface ActivityHandler {
  type: string;
  label: string;
  category: 'content' | 'practice' | 'gamification' | 'evaluation' | 'ai' | 'fallback';
  description: string;
  configSchema: z.ZodTypeAny;
  defaultCompletionRule: ActivityCompletionRule;
  evaluateCompletion(
    input: ActivityProgressEvaluationInput,
    rule: ActivityCompletionRule,
    config: Record<string, unknown>,
  ): ActivityCompletionEvaluation;
}

export interface ActivityConfigValidationResult {
  valid: boolean;
  degraded: boolean;
  normalizedConfig: Record<string, unknown>;
  errors: string[];
  warning?: string;
}

export interface ActivityRuntimeDescriptor {
  type: string;
  label: string;
  category: ActivityHandler['category'];
  degraded: boolean;
  fallbackMessage?: string;
  defaultCompletionRule: ActivityCompletionRule;
}
