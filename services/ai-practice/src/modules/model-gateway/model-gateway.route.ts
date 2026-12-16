import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { ModelGatewayService } from './model-gateway.service.js';

const createRouteSchema = z.object({
  task_type: z.enum(['chat', 'score', 'summary', 'asr', 'tts']),
  data_level: z.enum(['public', 'internal', 'sensitive']),
  model_id: z.coerce.number().int().positive(),
  priority: z.coerce.number().int().min(1).max(1000).default(100),
  fallback_policy: z.enum(['PRIVATE_ONLY', 'ALLOW_CLOUD', 'NONE']).default('ALLOW_CLOUD'),
});

const invokeModelSchema = z.object({
  task_type: z.enum(['chat', 'score', 'summary', 'asr', 'tts']).default('chat'),
  data_classification: z.enum(['public', 'internal', 'sensitive']).default('internal'),
  model_profile: z.string().max(100).optional(),
  trace_id: z.string().max(100).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['system', 'user', 'assistant']),
        content: z.string().min(1),
      }),
    )
    .min(1),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().int().positive().max(8192).optional(),
});

export function registerModelGatewayRoutes(
  app: FastifyInstance,
  modelGatewayService: ModelGatewayService,
  iamService: IamService,
): void {
  app.get('/api/v2/models', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const list = await modelGatewayService.listModels();
    return reply.send({ code: 0, message: 'success', data: { list } });
  });

  app.post('/api/v2/models/routes', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = createRouteSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`模型路由参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const result = await modelGatewayService.createRoute({
      taskType: parsed.data.task_type,
      dataLevel: parsed.data.data_level,
      modelId: parsed.data.model_id,
      priority: parsed.data.priority,
      fallbackPolicy: parsed.data.fallback_policy,
    });
    return reply.send({ code: 0, message: 'success', data: result });
  });

  app.post('/api/v2/models/invoke', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = invokeModelSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`模型调用参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const response = await modelGatewayService.invoke({
      taskType: parsed.data.task_type,
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      dataClassification: parsed.data.data_classification,
      modelProfile: parsed.data.model_profile,
      traceId: parsed.data.trace_id ?? `tr-${crypto.randomUUID()}`,
      input: {
        messages: parsed.data.messages,
        temperature: parsed.data.temperature,
        maxTokens: parsed.data.max_tokens,
      },
    });
    return reply.send({ code: 0, message: 'success', data: response });
  });

  app.get('/api/v2/models/usage', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const summary = await modelGatewayService.summarizeUsage(ctx.tenantId);
    return reply.send({ code: 0, message: 'success', data: summary });
  });
}
