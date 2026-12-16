import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import { verifyInternalServiceSecret } from '../../infrastructure/auth/internal-auth.js';
import type { DialogueService } from './dialogue.service.js';

const chatStreamBodySchema = z.object({
  session_id: z.string().min(1),
  user_id: z.coerce.number().int().positive(),
  message: z.string().min(1),
  provider: z.string().optional(),
  model: z.string().optional(),
});

export function registerDialogueRoutes(
  app: FastifyInstance,
  dialogueService: DialogueService,
  internalSecret: string,
): void {
  app.post('/internal/practice/chat/stream', async (request, reply) => {
    verifyInternalServiceSecret(request, internalSecret);

    const parsed = chatStreamBodySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        `Invalid request body: ${parsed.error.message}`,
        ErrorCode.BAD_REQUEST,
        400,
      );
    }

    const abortController = new AbortController();
    reply.raw.on('close', () => {
      if (!reply.raw.writableEnded) {
        abortController.abort();
      }
    });

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    try {
      for await (const evt of dialogueService.streamTurn({
        sessionNo: parsed.data.session_id,
        userId: parsed.data.user_id,
        message: parsed.data.message,
        providerName: parsed.data.provider,
        model: parsed.data.model,
        signal: abortController.signal,
      })) {
        reply.raw.write(`event: ${evt.event}\ndata: ${JSON.stringify(evt.data)}\n\n`);
      }
    } catch (error) {
      const code = error instanceof AppError ? error.code : ErrorCode.INTERNAL_ERROR;
      const message = error instanceof Error ? error.message : 'Stream failed';
      reply.raw.write(`event: error\ndata: ${JSON.stringify({ code, message })}\n\n`);
    } finally {
      reply.raw.end();
    }

    return reply;
  });
}
