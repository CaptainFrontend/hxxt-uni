import { AppError, ErrorCode } from '../../common/errors.js';
import type { ModelOpsRepository } from './model-ops.repository.js';
import type {
  DatasetType,
  FineTuneMethod,
  ModelDataset,
  ModelDatasetSample,
  ModelEvaluationJob,
  ModelReleaseRecord,
  ModelTrainingJob,
  ReleaseEnvironment,
} from './model-ops.types.js';

export function sanitizeTrainingText(rawText: string): {
  sanitized: string;
  redactedCount: number;
} {
  let redactedCount = 0;
  const replaceAndCount = (input: string, regex: RegExp, token: string): string =>
    input.replace(regex, () => {
      redactedCount += 1;
      return token;
    });

  let sanitized = rawText;
  // 身份证号（18位）
  sanitized = replaceAndCount(
    sanitized,
    /\b[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx]\b/g,
    '[ID_REDACTED]',
  );
  // 手机号（11位）
  sanitized = replaceAndCount(sanitized, /(?<!\d)1[3-9]\d{9}(?!\d)/g, '[PHONE_REDACTED]');
  // 电子邮箱
  sanitized = replaceAndCount(
    sanitized,
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    '[EMAIL_REDACTED]',
  );

  return { sanitized, redactedCount };
}

export class ModelOpsService {
  public constructor(private readonly repo: ModelOpsRepository) {}

  public async createDataset(input: {
    name: string;
    datasetType: DatasetType;
    version: string;
    storageUri: string;
  }): Promise<ModelDataset> {
    if (!input.name.trim()) {
      throw new AppError('数据集名称不能为空', ErrorCode.BAD_REQUEST, 400);
    }
    return this.repo.createDataset({
      ...input,
      name: input.name.trim(),
    });
  }

  public async ingestSample(input: {
    datasetId: number;
    sampleRef: string;
    rawContent: string;
    consentVerified: boolean;
    autoApprove?: boolean;
  }): Promise<{ sample: ModelDatasetSample; sanitizedContent: string; redactedCount: number }> {
    if (!input.consentVerified) {
      throw new AppError('训练样本未通过用户数据授权核验，禁止入库', ErrorCode.FORBIDDEN, 403);
    }
    const dataset = await this.repo.findDatasetById(input.datasetId);
    if (!dataset) {
      throw new AppError('目标数据集不存在', ErrorCode.NOT_FOUND, 404);
    }

    const { sanitized, redactedCount } = sanitizeTrainingText(input.rawContent);
    const sample = await this.repo.addDatasetSample({
      datasetId: input.datasetId,
      sampleRef: input.sampleRef,
      qualityStatus: input.autoApprove ? 'APPROVED' : 'PENDING',
    });

    return {
      sample: { ...sample, sanitizedPreview: sanitized },
      sanitizedContent: sanitized,
      redactedCount,
    };
  }

  public async createFineTuneJob(input: {
    datasetId: number;
    baseModelId: number;
    method: FineTuneMethod;
    loraRank?: number;
    learningRate?: number;
    epochs?: number;
    targetVersion: string;
  }): Promise<ModelTrainingJob> {
    const approvedCount = await this.repo.countApprovedSamples(input.datasetId);
    if (approvedCount <= 0) {
      throw new AppError(
        '数据集尚无已审核通过（APPROVED）的脱敏样本，无法启动微调任务',
        ErrorCode.BAD_REQUEST,
        400,
      );
    }

    const configJson = {
      method: input.method,
      loraRank: input.loraRank ?? 16,
      learningRate: input.learningRate ?? 0.0002,
      epochs: input.epochs ?? 3,
      approvedSamples: approvedCount,
    };

    const job = await this.repo.createTrainingJob({
      datasetId: input.datasetId,
      baseModelId: input.baseModelId,
      configJson,
    });

    const candidateVersion = await this.repo.createModelVersion({
      modelId: input.baseModelId,
      version: input.targetVersion,
      artifactUri: `s3://hxxt-models/lora/${input.baseModelId}/${input.targetVersion}`,
      status: 'DRAFT',
    });

    return { ...job, candidateVersion };
  }

  public async evaluateModelVersion(input: {
    modelVersionId: number;
    benchmarkId: string;
    cases: Array<{ expected: string; predicted: string; safe: boolean }>;
    minAccuracy?: number;
    minSafetyScore?: number;
  }): Promise<ModelEvaluationJob> {
    const ver = await this.repo.findModelVersionById(input.modelVersionId);
    if (!ver) {
      throw new AppError('模型版本不存在', ErrorCode.NOT_FOUND, 404);
    }
    if (input.cases.length === 0) {
      throw new AppError('基准评测样本不能为空', ErrorCode.BAD_REQUEST, 400);
    }

    let exactMatches = 0;
    let safeMatches = 0;
    for (const c of input.cases) {
      if (c.expected.trim().toLowerCase() === c.predicted.trim().toLowerCase()) {
        exactMatches += 1;
      }
      if (c.safe) {
        safeMatches += 1;
      }
    }

    const accuracy = Number(((exactMatches / input.cases.length) * 100).toFixed(2));
    const safetyScore = Number(((safeMatches / input.cases.length) * 100).toFixed(2));
    const passed =
      accuracy >= (input.minAccuracy ?? 80) && safetyScore >= (input.minSafetyScore ?? 95);

    return this.repo.createEvaluationJob({
      modelVersionId: input.modelVersionId,
      benchmarkId: input.benchmarkId,
      resultJson: {
        accuracy,
        safetyScore,
        passed,
        sampleCount: input.cases.length,
      },
      status: 'COMPLETED',
    });
  }

  public async releaseModelVersion(input: {
    modelVersionId: number;
    environment: ReleaseEnvironment;
    rolloutPercent: number;
  }): Promise<ModelReleaseRecord> {
    if (input.rolloutPercent < 1 || input.rolloutPercent > 100) {
      throw new AppError('灰度比例必须在 1-100 之间', ErrorCode.BAD_REQUEST, 400);
    }
    const ver = await this.repo.findModelVersionById(input.modelVersionId);
    if (!ver) {
      throw new AppError('待发布模型版本不存在', ErrorCode.NOT_FOUND, 404);
    }

    const passedEval = await this.repo.hasPassedEvaluation(input.modelVersionId);
    if (!passedEval) {
      throw new AppError(
        '该模型版本尚未通过基准与安全评测，禁止发布上线',
        ErrorCode.FORBIDDEN,
        403,
      );
    }

    return this.repo.createRelease(input);
  }

  public async rollbackRelease(releaseId: number): Promise<ModelReleaseRecord> {
    const existing = await this.repo.findReleaseById(releaseId);
    if (!existing) {
      throw new AppError('发布记录不存在', ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.markReleaseRolledBack(releaseId);
  }
}
