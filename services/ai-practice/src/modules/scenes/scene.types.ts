export type SceneDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type SceneStatus = 'DRAFT' | 'ACTIVE' | 'DISABLED';

export interface SceneRoleItem {
  code: string;
  name: string;
  difficulty: SceneDifficulty;
  focus: string;
  speaking_style: string;
  forbidden_behaviors?: string[];
}

export interface SceneDifficultyRule {
  label: string;
  role_code: string;
  follow_up_intensity: 'gentle' | 'result_oriented' | 'high_pressure';
  max_turns: number;
  strictness: 'guided' | 'standard' | 'strict';
}

export interface SceneStageConfig {
  stage: number;
  code: string;
  name: string;
  goal: string;
}

export interface SceneConversationStrategy {
  training_types: string[];
  opening_prompt: string;
  stages: SceneStageConfig[];
  vague_patterns: string[];
  probe_rules: string[];
}

export interface SceneEvaluationDimensionConfig {
  code: string;
  name: string;
  weight: number;
  criteria: string;
  recommended_training: string;
}

export interface SceneEvaluationRule {
  rule_version: number;
  total_score: number;
  require_evidence: boolean;
  mark_missing_data: boolean;
  dimensions: SceneEvaluationDimensionConfig[];
  grades: Array<{ min: number; label: string }>;
}

export interface PracticeSceneTemplate {
  id: number;
  tenantId: number;
  sceneCode: string;
  sceneName: string;
  category: string;
  description: string;
  trainingObjectives: string[];
  aiRoleConfig: { roles: SceneRoleItem[] };
  difficultyConfig: Record<SceneDifficulty, SceneDifficultyRule>;
  conversationStrategy: SceneConversationStrategy;
  evaluationRule: SceneEvaluationRule;
  interactionModes: string[];
  durationConfig: { recommended_minutes: number; min_minutes: number; max_minutes: number };
  status: SceneStatus;
  version: number;
}

export interface TranscriptMessageInput {
  messageId: string;
  speaker: 'user' | 'assistant';
  content: string;
}

export interface DynamicTurnPlan {
  sceneCode: string;
  sceneVersion: number;
  difficulty: SceneDifficulty;
  trainingType: string;
  role: SceneRoleItem;
  currentStage: SceneStageConfig;
  turnCount: number;
  maxTurns: number;
  shouldClose: boolean;
  vagueAnswerDetected: boolean;
  matchedVagueTerms: string[];
  missingQuantifiedData: boolean;
  systemPrompt: string;
  suggestedFollowUpFocus: string;
}

export interface SceneDimensionScore {
  dimensionCode: string;
  dimensionName: string;
  weight: number;
  score: number;
  weightedScore: number;
  reason: string;
  evidenceMissing: boolean;
  evidence: Array<{ messageId: string; quote: string }>;
  suggestion: string;
}

export interface SceneQaReviewItem {
  aiQuestion: string;
  learnerAnswer: string;
  learnerMessageId: string;
  issue: string;
  comment: string;
  suggestedApproach: string;
}

export interface SceneEvaluationReport {
  sceneCode: string;
  sceneName: string;
  ruleVersion: number;
  difficulty: SceneDifficulty;
  totalScore: number;
  grade: string;
  summary: string;
  dimensions: SceneDimensionScore[];
  strengths: string[];
  weaknesses: string[];
  qaReview: SceneQaReviewItem[];
  suggestions: string[];
  recommendedTraining: string[];
}

export interface SceneReviewRecord {
  id: number;
  tenantId: number;
  sessionNo: string;
  sceneCode: string;
  reviewerId: number;
  adjustedScore: number | null;
  reviewComment: string;
  rescoreRequested: boolean;
}
