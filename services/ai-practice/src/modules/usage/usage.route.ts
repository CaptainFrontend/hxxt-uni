import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import { verifyInternalServiceSecret } from '../../infrastructure/auth/internal-auth.js';
import type { UsageService } from './usage.service.js';

const recordUsageSchema = z.object({
  session_id: z.coerce.number().int().positive(),
  user_id: z.coerce.number().int().positive(),
  provider: z.string().min(1),
  model: z.string().min(1),
  usage_type: z.enum(['llm', 'stt', 'tts', 'realtime']),
  input_units: z.coerce.number().min(0),
  output_units: z.coerce.number().min(0),
  request_id: z.string().min(1),
  currency: z.string().default('CNY'),
});

export function registerUsageRoutes(
  app: FastifyInstance,
  usageService: UsageService,
  internalSecret: string,
): void {
  app.post('/internal/practice/usage/record', async (request) => {
    verifyInternalServiceSecret(request, internalSecret);
    const parsed = recordUsageSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        `Invalid request body: ${parsed.error.message}`,
        ErrorCode.BAD_REQUEST,
        400,
      );
    }

    const record = await usageService.recordIdempotent({
      sessionId: parsed.data.session_id,
      userId: parsed.data.user_id,
      provider: parsed.data.provider,
      model: parsed.data.model,
      usageType: parsed.data.usage_type,
      inputUnits: parsed.data.input_units,
      outputUnits: parsed.data.output_units,
      requestId: parsed.data.request_id,
      currency: parsed.data.currency,
    });

    return { code: 0, message: 'ok', data: record };
  });

  app.get('/internal/practice/usage/session/:sessionId', async (request) => {
    verifyInternalServiceSecret(request, internalSecret);
    const params = request.params as { sessionId?: string };
    const sessionId = Number(params.sessionId);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AppError('Invalid sessionId', ErrorCode.BAD_REQUEST, 400);
    }

    const summary = await usageService.getSessionSummary(sessionId);
    return { code: 0, message: 'ok', data: summary };
  });
}
