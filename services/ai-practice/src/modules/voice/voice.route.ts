import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import { verifyInternalServiceSecret } from '../../infrastructure/auth/internal-auth.js';
import type { PracticeSessionRepository } from '../session/session.repository.js';
import type { LiveKitTokenService } from './livekit-token.service.js';

const tokenBodySchema = z.object({
  session_id: z.string().min(1),
  user_id: z.coerce.number().int().positive(),
  ttl_seconds: z.coerce.number().int().min(60).max(1800).optional(),
});

const transcriptBodySchema = z.object({
  session_id: z.string().min(1),
  user_id: z.coerce.number().int().positive(),
  speaker: z.enum(['user', 'assistant']),
  content: z.string().min(1),
  audio_url: z.string().nullable().optional(),
  audio_duration: z.coerce.number().int().min(0).default(0),
  provider: z.string().default('livekit'),
  model: z.string().default('voice-agent'),
  trace_id: z.string().default(''),
});

export function registerVoiceRoutes(
  app: FastifyInstance,
  tokenService: LiveKitTokenService,
  sessionRepo: PracticeSessionRepository,
  internalSecret: string,
): void {
  app.post('/internal/practice/voice/token', async (request) => {
    verifyInternalServiceSecret(request, internalSecret);
    const parsed = tokenBodySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        `Invalid request body: ${parsed.error.message}`,
        ErrorCode.BAD_REQUEST,
        400,
      );
    }

    const result = await tokenService.issueRoomToken(
      parsed.data.session_id,
      parsed.data.user_id,
      parsed.data.ttl_seconds,
    );

    return { code: 0, message: 'ok', data: result };
  });

  app.post('/internal/practice/voice/transcript', async (request) => {
    verifyInternalServiceSecret(request, internalSecret);
    const parsed = transcriptBodySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        `Invalid request body: ${parsed.error.message}`,
        ErrorCode.BAD_REQUEST,
        400,
      );
    }

    const session = await sessionRepo.findSessionContext(
      parsed.data.session_id,
      parsed.data.user_id,
    );
    if (!session) {
      throw new AppError('Session not found or access denied', ErrorCode.NOT_FOUND, 404);
    }

    if (session.status === 'CREATED') {
      await sessionRepo.updateSessionStatus(session.id, 'ACTIVE');
    }

    const sequence = await sessionRepo.getNextSequence(session.id);
    const messageNo = `MSG_${randomUUID().replace(/-/g, '')}`;

    const record = await sessionRepo.appendMessage({
      messageNo,
      sessionId: session.id,
      userId: parsed.data.user_id,
      speaker: parsed.data.speaker,
      messageType: 'transcript',
      content: parsed.data.content,
      audioUrl: parsed.data.audio_url ?? null,
      audioDuration: parsed.data.audio_duration,
      sequence,
      provider: parsed.data.provider,
      model: parsed.data.model,
      traceId: parsed.data.trace_id,
    });

    if (parsed.data.speaker === 'assistant') {
      await sessionRepo.updateTurnAndSummary(
        session.id,
        session.totalTurns + 1,
        session.contextSummary,
      );
    }

    return { code: 0, message: 'ok', data: record };
  });
}
