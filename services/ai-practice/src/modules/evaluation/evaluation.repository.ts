import type { ValidatedEvaluationOutput } from './evaluation.schema.js';

export type EvaluationStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface EvaluationRecord {
  id: number;
  sessionId: number;
  userId: number;
  totalScore: number;
  grade: string;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  nextTraining: string[];
  status: EvaluationStatus;
  model: string;
}

export interface EvaluationRepository {
  findBySessionId(sessionId: number): Promise<EvaluationRecord | null>;
  upsertProcessing(sessionId: number, userId: number, model: string): Promise<number>;
  saveCompleted(
    evaluationId: number,
    result: ValidatedEvaluationOutput,
    model: string,
  ): Promise<void>;
  markFailed(evaluationId: number, reason: string): Promise<void>;
}
