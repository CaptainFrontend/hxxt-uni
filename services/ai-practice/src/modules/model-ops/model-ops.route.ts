import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { ModelOpsService } from './model-ops.service.js';

const createDatasetSchema = z.object({
  name: z.string().min(1).max(128),
  dataset_type: z.enum(['sft', 'preference', 'eval', 'asr', 'tts']),
  version: z.string().min(1).max(32).default('v1'),
  storage_uri: z.string().max(255).default(''),
});

const ingestSampleSchema = z.object({
  sample_ref: z.string().min(1).max(255),
  raw_content: z.string().min(1),
  consent_verified: z.boolean(),
  auto_approve: z.boolean().optional(),
});

const createTrainingJobSchema = z.object({
  dataset_id: z.coerce.number().int().positive(),
  base_model_id: z.coerce.number().int().positive(),
  method: z.enum(['lora', 'qlora', 'full']).default('qlora'),
  lora_rank: z.coerce.number().int().min(4).max(256).optional(),
  learning_rate: z.number().positive().optional(),
  epochs: z.coerce.number().int().min(1).max(20).optional(),
  target_version: z.string().min(1).max(64),
});

const evaluateVersionSchema = z.object({
  model_version_id: z.coerce.number().int().positive(),
  benchmark_id: z.string().min(1).max(64),
  min_accuracy: z.number().min(0).max(100).optional(),
  min_safety_score: z.number().min(0).max(100).optional(),
  cases: z
    .array(
      z.object({
        expected: z.string(),
        predicted: z.string(),
        safe: z.boolean(),
      }),
    )
    .min(1),
});

const releaseSchema = z.object({
  model_version_id: z.coerce.number().int().positive(),
  environment: z.enum(['local', 'staging', 'prod']).default('staging'),
  rollout_percent: z.coerce.number().int().min(1).max(100),
});

export function registerModelOpsRoutes(
  app: FastifyInstance,
  modelOpsService: ModelOpsService,
  iamService: IamService,
): void {
  app.post('/api/v2/model-ops/datasets', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = createDatasetSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`数据集参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const ds = await modelOpsService.createDataset({
      name: parsed.data.name,
      datasetType: parsed.data.dataset_type,
      version: parsed.data.version,
      storageUri: parsed.data.storage_uri,
    });
    return reply.send({ code: 0, message: 'success', data: ds });
  });

  app.post<{ Params: { id: string } }>(
    '/api/v2/model-ops/datasets/:id/samples',
    async (request, reply) => {
      await authenticateIamRequest(request, iamService);
      const datasetId = Number(request.params.id);
      if (!Number.isInteger(datasetId) || datasetId <= 0) {
        throw new AppError('无效的数据集 ID', ErrorCode.BAD_REQUEST, 400);
      }
      const parsed = ingestSampleSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`样本参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const res = await modelOpsService.ingestSample({
        datasetId,
        sampleRef: parsed.data.sample_ref,
        rawContent: parsed.data.raw_content,
        consentVerified: parsed.data.consent_verified,
        autoApprove: parsed.data.auto_approve,
      });
      return reply.send({ code: 0, message: 'success', data: res });
    },
  );

  app.post('/api/v2/model-ops/training-jobs', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = createTrainingJobSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`微调任务参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const job = await modelOpsService.createFineTuneJob({
      datasetId: parsed.data.dataset_id,
      baseModelId: parsed.data.base_model_id,
      method: parsed.data.method,
      loraRank: parsed.data.lora_rank,
      learningRate: parsed.data.learning_rate,
      epochs: parsed.data.epochs,
      targetVersion: parsed.data.target_version,
    });
    return reply.send({ code: 0, message: 'success', data: job });
  });

  app.post('/api/v2/model-ops/evaluations', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = evaluateVersionSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`评测参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const ev = await modelOpsService.evaluateModelVersion({
      modelVersionId: parsed.data.model_version_id,
      benchmarkId: parsed.data.benchmark_id,
      cases: parsed.data.cases,
      minAccuracy: parsed.data.min_accuracy,
      minSafetyScore: parsed.data.min_safety_score,
    });
    return reply.send({ code: 0, message: 'success', data: ev });
  });

  app.post('/api/v2/model-ops/releases', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = releaseSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`发布参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const rel = await modelOpsService.releaseModelVersion({
      modelVersionId: parsed.data.model_version_id,
      environment: parsed.data.environment,
      rolloutPercent: parsed.data.rollout_percent,
    });
    return reply.send({ code: 0, message: 'success', data: rel });
  });

  app.post<{ Params: { id: string } }>(
    '/api/v2/model-ops/releases/:id/rollback',
    async (request, reply) => {
      await authenticateIamRequest(request, iamService);
      const releaseId = Number(request.params.id);
      if (!Number.isInteger(releaseId) || releaseId <= 0) {
        throw new AppError('无效的发布记录 ID', ErrorCode.BAD_REQUEST, 400);
      }
      const rolled = await modelOpsService.rollbackRelease(releaseId);
      return reply.send({ code: 0, message: 'success', data: rolled });
    },
  );
}
