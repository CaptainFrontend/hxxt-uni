import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { SpeechService } from './speech.service.js';

const asrEvalSchema = z.object({
  pairs: z
    .array(
      z.object({
        reference: z.string().min(1),
        hypothesis: z.string(),
      }),
    )
    .min(1),
  extra_terms: z.record(z.string()).optional(),
});

const transcribeSchema = z.object({
  audio_base64: z.string().min(1),
  mime_type: z.string().default('audio/wav'),
  language: z.string().optional(),
  extra_terms: z.record(z.string()).optional(),
});

const synthesizeSchema = z.object({
  text: z.string().min(1).max(2000),
  voice_id: z.string().default('hxxt-teacher-female'),
  speed: z.number().min(0.5).max(2.0).optional(),
  format: z.enum(['mp3', 'wav', 'pcm']).optional(),
});

export function registerSpeechRoutes(
  app: FastifyInstance,
  speechService: SpeechService,
  iamService: IamService,
): void {
  app.get('/api/v2/speech/voices', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    return reply.send({ code: 0, message: 'success', data: { list: speechService.listVoices() } });
  });

  app.post('/api/v2/speech/asr/evaluate', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = asrEvalSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`ASR 评测参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const result = speechService.evaluateAsrAccuracy(parsed.data.pairs, parsed.data.extra_terms);
    return reply.send({ code: 0, message: 'success', data: result });
  });

  app.post('/api/v2/speech/asr/transcribe', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = transcribeSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`ASR 识别参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const result = await speechService.transcribeAudio({
      audioBase64: parsed.data.audio_base64,
      mimeType: parsed.data.mime_type,
      language: parsed.data.language,
      extraTerms: parsed.data.extra_terms,
    });
    return reply.send({ code: 0, message: 'success', data: result });
  });

  app.post('/api/v2/speech/tts/synthesize', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = synthesizeSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`TTS 合成参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const result = await speechService.synthesizeSpeech({
      text: parsed.data.text,
      voiceId: parsed.data.voice_id,
      speed: parsed.data.speed,
      format: parsed.data.format,
    });
    return reply.send({ code: 0, message: 'success', data: result });
  });
}
