import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import { verifyInternalServiceSecret } from '../../infrastructure/auth/internal-auth.js';
import type { EvaluationService } from './evaluation.service.js';

const runEvalBodySchema = z.object({
  session_id: z.string().min(1),
  user_id: z.coerce.number().int().positive(),
});

export function registerEvaluationRoutes(
  app: FastifyInstance,
  evaluationService: EvaluationService,
  internalSecret: string,
): void {
  app.post('/internal/practice/evaluation/run', async (request) => {
    verifyInternalServiceSecret(request, internalSecret);

    const parsed = runEvalBodySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        `Invalid request body: ${parsed.error.message}`,
        ErrorCode.BAD_REQUEST,
        400,
      );
    }

    const record = await evaluationService.evaluateSession(
      parsed.data.session_id,
      parsed.data.user_id,
    );

    return {
      code: 0,
      message: 'ok',
      data: record,
    };
  });
}
