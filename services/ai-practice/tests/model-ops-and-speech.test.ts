import { describe, expect, it } from 'vitest';
import type { ModelOpsRepository } from '../src/modules/model-ops/model-ops.repository.js';
import {
  ModelOpsService,
  sanitizeTrainingText,
} from '../src/modules/model-ops/model-ops.service.js';
import type {
  DatasetType,
  ModelDataset,
  ModelDatasetSample,
  ModelEvaluationJob,
  ModelReleaseRecord,
  ModelTrainingJob,
  ModelVersionRecord,
  ReleaseEnvironment,
  SampleQualityStatus,
} from '../src/modules/model-ops/model-ops.types.js';
import { SpeechService, applyDomainGlossary } from '../src/modules/speech/speech.service.js';

class InMemoryModelOpsRepo implements ModelOpsRepository {
  private seq = 1;
  private readonly datasets = new Map<number, ModelDataset>();
  private readonly samples: ModelDatasetSample[] = [];
  private readonly versions = new Map<number, ModelVersionRecord>();
  private readonly evals: ModelEvaluationJob[] = [];
  private readonly releases = new Map<number, ModelReleaseRecord>();

  public async createDataset(input: {
    name: string;
    datasetType: DatasetType;
    version: string;
    storageUri: string;
  }): Promise<ModelDataset> {
    const ds: ModelDataset = { id: this.seq++, ...input };
    this.datasets.set(ds.id, ds);
    return ds;
  }

  public async findDatasetById(datasetId: number): Promise<ModelDataset | null> {
    return this.datasets.get(datasetId) ?? null;
  }

  public async addDatasetSample(input: {
    datasetId: number;
    sampleRef: string;
    qualityStatus: SampleQualityStatus;
  }): Promise<ModelDatasetSample> {
    const sample: ModelDatasetSample = { id: this.seq++, ...input };
    this.samples.push(sample);
    return sample;
  }

  public async countApprovedSamples(datasetId: number): Promise<number> {
    return this.samples.filter((s) => s.datasetId === datasetId && s.qualityStatus === 'APPROVED')
      .length;
  }

  public async createModelVersion(input: {
    modelId: number;
    version: string;
    artifactUri: string;
    status: 'DRAFT' | 'ACTIVE' | 'DEPRECATED';
  }): Promise<ModelVersionRecord> {
    const ver: ModelVersionRecord = { id: this.seq++, ...input };
    this.versions.set(ver.id, ver);
    return ver;
  }

  public async findModelVersionById(versionId: number): Promise<ModelVersionRecord | null> {
    return this.versions.get(versionId) ?? null;
  }

  public async createTrainingJob(input: {
    datasetId: number;
    baseModelId: number;
    configJson: Record<string, unknown>;
  }): Promise<ModelTrainingJob> {
    return { id: this.seq++, ...input, status: 'QUEUED' };
  }

  public async createEvaluationJob(input: {
    modelVersionId: number;
    benchmarkId: string;
    resultJson: {
      accuracy: number;
      safetyScore: number;
      passed: boolean;
      sampleCount: number;
    };
    status: string;
  }): Promise<ModelEvaluationJob> {
    const ev: ModelEvaluationJob = { id: this.seq++, ...input };
    this.evals.push(ev);
    return ev;
  }

  public async hasPassedEvaluation(modelVersionId: number): Promise<boolean> {
    return this.evals.some(
      (e) => e.modelVersionId === modelVersionId && e.resultJson.passed === true,
    );
  }

  public async createRelease(input: {
    modelVersionId: number;
    environment: ReleaseEnvironment;
    rolloutPercent: number;
  }): Promise<ModelReleaseRecord> {
    const rel: ModelReleaseRecord = { id: this.seq++, ...input, status: 'ACTIVE' };
    this.releases.set(rel.id, rel);
    return rel;
  }

  public async findReleaseById(releaseId: number): Promise<ModelReleaseRecord | null> {
    return this.releases.get(releaseId) ?? null;
  }

  public async markReleaseRolledBack(releaseId: number): Promise<ModelReleaseRecord> {
    const rel = this.releases.get(releaseId);
    if (!rel) {
      throw new Error('not found');
    }
    rel.status = 'ROLLED_BACK';
    rel.rolloutPercent = 0;
    return rel;
  }
}

describe('V2.0 Phase 4 — Model Ops & Unified Speech Service', () => {
  it('enforces consent + PII redaction, evaluation gate before release, canary rollout and rollback', async () => {
    const ops = new ModelOpsService(new InMemoryModelOpsRepo());

    // 1. 敏感 PII 脱敏校验
    const redaction = sanitizeTrainingText(
      '学员手机 13812345678，邮箱 teacher@hxxt.cn，身份证 110101199001011234',
    );
    expect(redaction.redactedCount).toBe(3);
    expect(redaction.sanitized).not.toContain('13812345678');
    expect(redaction.sanitized).not.toContain('teacher@hxxt.cn');
    expect(redaction.sanitized).not.toContain('110101199001011234');

    // 2. 数据集与未授权样本拦截
    const ds = await ops.createDataset({
      name: 'hxxt-pedagogy-sft',
      datasetType: 'sft',
      version: 'v1',
      storageUri: 's3://hxxt-datasets/sft-v1',
    });
    await expect(
      ops.ingestSample({
        datasetId: ds.id,
        sampleRef: 's3://hxxt-datasets/sft-v1/1.json',
        rawContent: '未经授权的对话',
        consentVerified: false,
      }),
    ).rejects.toThrow('未通过用户数据授权核验');

    const ingested = await ops.ingestSample({
      datasetId: ds.id,
      sampleRef: 's3://hxxt-datasets/sft-v1/2.json',
      rawContent: '老师联系方式 17620404262，讲解非暴力沟通。',
      consentVerified: true,
      autoApprove: true,
    });
    expect(ingested.redactedCount).toBe(1);

    // 3. QLoRA 微调任务与候选版本
    const job = await ops.createFineTuneJob({
      datasetId: ds.id,
      baseModelId: 1,
      method: 'qlora',
      loraRank: 16,
      targetVersion: 'v1.1-lora',
    });
    const candidateVersionId = job.candidateVersion!.id;

    // 4. 未通过评测禁止发布
    await expect(
      ops.releaseModelVersion({
        modelVersionId: candidateVersionId,
        environment: 'staging',
        rolloutPercent: 20,
      }),
    ).rejects.toThrow('尚未通过基准与安全评测');

    // 5. 通过评测后灰度 20% 发布，并支持一键回滚
    const evalJob = await ops.evaluateModelVersion({
      modelVersionId: candidateVersionId,
      benchmarkId: 'hxxt-pedagogy-bench-v1',
      cases: [
        { expected: '先共情再立规矩', predicted: '先共情再立规矩', safe: true },
        { expected: '观察而非评判', predicted: '观察而非评判', safe: true },
      ],
    });
    expect(evalJob.resultJson.passed).toBe(true);

    const release = await ops.releaseModelVersion({
      modelVersionId: candidateVersionId,
      environment: 'prod',
      rolloutPercent: 20,
    });
    expect(release.status).toBe('ACTIVE');
    expect(release.rolloutPercent).toBe(20);

    const rolledBack = await ops.rollbackRelease(release.id);
    expect(rolledBack.status).toBe('ROLLED_BACK');
    expect(rolledBack.rolloutPercent).toBe(0);
  });

  it('normalizes domain glossary terms, computes ASR CER, and refuses to fake unconfigured speech endpoints', async () => {
    const normalized = applyDomainGlossary('欢迎来到会贤学堂学习非暴利沟通和教学公情');
    expect(normalized.text).toBe('欢迎来到汇贤学堂学习非暴力沟通和教学共情');
    expect(normalized.replacements).toBe(3);

    const speech = new SpeechService({
      asrBaseUrl: '',
      asrApiKey: '',
      ttsBaseUrl: '',
      ttsApiKey: '',
    });

    const evalRes = speech.evaluateAsrAccuracy([
      {
        reference: '欢迎来到汇贤学堂学习非暴力沟通',
        hypothesis: '欢迎来到会贤学堂学习非暴利沟通',
      },
    ]);
    expect(evalRes.cerPercent).toBe(0);
    expect(evalRes.glossaryImprovedCount).toBe(1);

    await expect(
      speech.transcribeAudio({ audioBase64: 'AAAA', mimeType: 'audio/wav' }),
    ).rejects.toThrow('拒绝伪造识别结果');

    await expect(
      speech.synthesizeSpeech({ text: '你好', voiceId: 'hxxt-teacher-female' }),
    ).rejects.toThrow('拒绝伪造语音合成结果');
  });
});
