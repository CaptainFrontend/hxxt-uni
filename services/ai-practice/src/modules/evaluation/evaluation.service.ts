import { AppError, ErrorCode } from '../../common/errors.js';
import type { DifyClient } from '../../integrations/dify/dify.client.js';
import type { PracticeSessionRepository } from '../session/session.repository.js';
import type { EvaluationRecord, EvaluationRepository } from './evaluation.repository.js';
import { validateEvaluationResult } from './evaluation.schema.js';

export class EvaluationService {
  constructor(
    private readonly sessionRepo: PracticeSessionRepository,
    private readonly evaluationRepo: EvaluationRepository,
    private readonly difyClient: DifyClient,
    private readonly scoringModelName = 'dify-scoring-workflow',
  ) {}

  public async evaluateSession(sessionNo: string, userId: number): Promise<EvaluationRecord> {
    const session = await this.sessionRepo.findSessionContext(sessionNo, userId);
    if (!session) {
      throw new AppError('Session not found or access denied', ErrorCode.NOT_FOUND, 404);
    }

    const existing = await this.evaluationRepo.findBySessionId(session.id);
    if (existing && existing.status === 'COMPLETED') {
      return existing;
    }

    const messages = await this.sessionRepo.listMessages(session.id);
    const learnerMessageIds = new Set(
      messages.filter((m) => m.speaker === 'user').map((m) => m.messageNo),
    );

    if (learnerMessageIds.size === 0) {
      throw new AppError(
        'Cannot evaluate session without learner messages',
        ErrorCode.BAD_REQUEST,
        400,
      );
    }

    const evaluationId = await this.evaluationRepo.upsertProcessing(
      session.id,
      userId,
      this.scoringModelName,
    );

    try {
      const transcript = messages
        .filter((m) => m.speaker === 'user' || m.speaker === 'assistant')
        .map((m) => ({
          message_id: m.messageNo,
          speaker: m.speaker,
          content: m.content,
          sequence: m.sequence,
        }));

      const difyResult = await this.difyClient.runWorkflow({
        user: `user_${userId}`,
        inputs: {
          session_id: session.sessionNo,
          scenario_name: session.scenario.name,
          scenario_objectives: JSON.stringify(session.scenario.objectives),
          transcript_json: JSON.stringify(transcript),
        },
      });

      const rawEvaluation =
        typeof difyResult.outputs.result === 'string'
          ? JSON.parse(difyResult.outputs.result)
          : (difyResult.outputs.result ?? difyResult.outputs);

      const validated = validateEvaluationResult(rawEvaluation, learnerMessageIds);
      await this.evaluationRepo.saveCompleted(evaluationId, validated, this.scoringModelName);
      await this.sessionRepo.updateSessionStatus(session.id, 'COMPLETED');

      const saved = await this.evaluationRepo.findBySessionId(session.id);
      if (!saved) {
        throw new AppError('Saved evaluation could not be loaded', ErrorCode.INTERNAL_ERROR, 500);
      }
      return saved;
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Evaluation failed';
      await this.evaluationRepo.markFailed(evaluationId, reason);
      throw error;
    }
  }
}
