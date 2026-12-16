export type InteractiveQuestionType =
  | 'single_choice'
  | 'multiple_choice'
  | 'true_false'
  | 'fill_blank'
  | 'drag_sort'
  | 'matching'
  | 'text_rewrite';

export type GameCode =
  | 'structure_puzzle'
  | 'data_spotter'
  | 'challenge_60s'
  | 'scenario_decision'
  | 'leader_followup'
  | (string & {});

export type MaterialFileType = 'video' | 'audio' | 'image' | 'pdf' | 'ppt' | 'doc';
export type AssignmentType = 'text' | 'file' | 'voice' | 'mixed';
export type AssessmentStage = 'entry_diagnostic' | 'chapter_quiz' | 'stage_exam' | 'final_exam';
export type PortfolioSectionKey =
  | 'job_profile'
  | 'work_goals'
  | 'work_achievements'
  | 'data_evidence'
  | 'problem_analysis'
  | 'improvement_plan'
  | 'report_outline'
  | 'training_results';

export type ConsentScope = 'portfolio_ai_context' | 'audio_recording' | 'video_recording';

export interface EduQuestionBank {
  id: number;
  tenantId: number;
  courseId: number;
  name: string;
  description: string;
  createdAt: string;
}

export interface EduQuestion {
  id: number;
  tenantId: number;
  bankId: number;
  questionType: InteractiveQuestionType;
  stem: string;
  options: Record<string, unknown>;
  answer: Record<string, unknown>;
  explanation: string;
  dimensionCode: string;
  difficulty: string;
  score: number;
}

export interface EduExerciseAttempt {
  id: number;
  tenantId: number;
  userId: number;
  courseId: number;
  activityId: number;
  questionId: number;
  questionType: InteractiveQuestionType;
  userAnswer: unknown;
  isCorrect: boolean;
  score: number;
  maxScore: number;
  feedback: string;
  createdAt: string;
}

export interface EduGameConfig {
  id: number;
  tenantId: number;
  courseId: number;
  gameCode: GameCode;
  title: string;
  description: string;
  levelNo: number;
  config: Record<string, unknown>;
  passScore: number;
  pointsReward: number;
  badgeCode: string | null;
  hints: string[];
  status: string;
}

export interface EduGameRecord {
  id: number;
  tenantId: number;
  userId: number;
  courseId: number;
  activityId: number;
  gameCode: GameCode;
  levelNo: number;
  score: number;
  maxScore: number;
  passed: boolean;
  pointsEarned: number;
  hintsUsed: number;
  spentSeconds: number;
  detail: Record<string, unknown> | null;
  createdAt: string;
}

export interface EduBadge {
  badgeCode: string;
  name: string;
  description: string;
  icon: string;
  awardedAt?: string;
}

export interface EduMaterial {
  id: number;
  tenantId: number;
  courseId: number;
  title: string;
  fileType: MaterialFileType;
  fileUrl: string;
  previewUrl: string;
  allowDownload: boolean;
  allowOnlineEdit: boolean;
  portfolioSection: string | null;
  contentTemplate: Record<string, unknown> | null;
  createdAt: string;
}

export interface EduAssignment {
  id: number;
  tenantId: number;
  courseId: number;
  activityId: number;
  title: string;
  assignmentType: AssignmentType;
  prompt: string;
  rubric: string[];
  portfolioSection: PortfolioSectionKey | null;
  maxScore: number;
  passScore: number;
}

export interface EduAssignmentSubmission {
  id: number;
  tenantId: number;
  assignmentId: number;
  courseId: number;
  activityId: number;
  userId: number;
  submissionType: AssignmentType;
  textContent: string;
  fileUrl: string;
  voiceUrl: string;
  voiceTranscript: string;
  status: 'SUBMITTED' | 'GRADED';
  score: number | null;
  feedback: string;
  gradedBy: number | null;
  gradedAt: string | null;
  createdAt: string;
}

export interface EduAssessment {
  id: number;
  tenantId: number;
  courseId: number;
  stage: AssessmentStage;
  title: string;
  description: string;
  questionIds: number[];
  scoringRule: Record<string, unknown>;
  passScore: number;
  timeLimitSeconds: number;
}

export interface EduAssessmentAttempt {
  id: number;
  tenantId: number;
  assessmentId: number;
  courseId: number;
  userId: number;
  stage: AssessmentStage;
  answers: Array<{ questionId: number; answer: unknown }>;
  totalScore: number;
  maxScore: number;
  passed: boolean;
  dimensionScores: Record<string, { score: number; maxScore: number }>;
  report: Record<string, unknown>;
  createdAt: string;
}

export interface EduPortfolioSection {
  id: number;
  tenantId: number;
  userId: number;
  courseId: number;
  sectionKey: PortfolioSectionKey;
  title: string;
  content: Record<string, unknown>;
  sourceActivityId: number | null;
  currentVersion: number;
  aiAuthorized: boolean;
  authorizedAt: string | null;
  updatedAt: string;
}

export interface EduPortfolioVersion {
  id: number;
  portfolioId: number;
  versionNo: number;
  content: Record<string, unknown>;
  sourceActivityId: number | null;
  changeNote: string;
  createdAt: string;
}

export interface EduConsentRecord {
  id: number;
  tenantId: number;
  userId: number;
  courseId: number;
  scope: ConsentScope;
  granted: boolean;
  note: string;
  updatedAt: string;
}
