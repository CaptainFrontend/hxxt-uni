import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { ModelOpsRepository } from './model-ops.repository.js';
import type {
  DatasetType,
  ModelDataset,
  ModelDatasetSample,
  ModelEvaluationJob,
  ModelReleaseRecord,
  ModelTrainingJob,
  ModelVersionRecord,
  ReleaseEnvironment,
  ReleaseStatus,
  SampleQualityStatus,
} from './model-ops.types.js';

interface DatasetRow extends RowDataPacket {
  id: number;
  name: string;
  dataset_type: DatasetType;
  version: string;
  storage_uri: string;
}

interface CountRow extends RowDataPacket {
  cnt: number;
}

interface VersionRow extends RowDataPacket {
  id: number;
  model_id: number;
  version: string;
  artifact_uri: string;
  status: 'DRAFT' | 'ACTIVE' | 'DEPRECATED';
}

interface EvalPassRow extends RowDataPacket {
  result_json: string | { passed?: boolean } | null;
}

interface ReleaseRow extends RowDataPacket {
  id: number;
  model_version_id: number;
  environment: ReleaseEnvironment;
  rollout_percent: number;
  status: ReleaseStatus;
}

export class MysqlModelOpsRepository implements ModelOpsRepository {
  public constructor(private readonly pool: Pool) {}

  public async createDataset(input: {
    name: string;
    datasetType: DatasetType;
    version: string;
    storageUri: string;
  }): Promise<ModelDataset> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO model_datasets (name, dataset_type, version, storage_uri)
       VALUES (?, ?, ?, ?)`,
      [input.name, input.datasetType, input.version, input.storageUri],
    );
    return {
      id: Number(res.insertId),
      ...input,
    };
  }

  public async findDatasetById(datasetId: number): Promise<ModelDataset | null> {
    const [rows] = await this.pool.query<DatasetRow[]>(
      `SELECT id, name, dataset_type, version, storage_uri FROM model_datasets WHERE id = ? LIMIT 1`,
      [datasetId],
    );
    const r = rows[0];
    if (!r) {
      return null;
    }
    return {
      id: Number(r.id),
      name: r.name,
      datasetType: r.dataset_type,
      version: r.version,
      storageUri: r.storage_uri,
    };
  }

  public async addDatasetSample(input: {
    datasetId: number;
    sampleRef: string;
    qualityStatus: SampleQualityStatus;
  }): Promise<ModelDatasetSample> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO model_dataset_samples (dataset_id, sample_ref, quality_status)
       VALUES (?, ?, ?)`,
      [input.datasetId, input.sampleRef, input.qualityStatus],
    );
    return {
      id: Number(res.insertId),
      datasetId: input.datasetId,
      sampleRef: input.sampleRef,
      qualityStatus: input.qualityStatus,
    };
  }

  public async countApprovedSamples(datasetId: number): Promise<number> {
    const [rows] = await this.pool.query<CountRow[]>(
      `SELECT COUNT(*) AS cnt FROM model_dataset_samples WHERE dataset_id = ? AND quality_status = 'APPROVED'`,
      [datasetId],
    );
    return Number(rows[0]?.cnt ?? 0);
  }

  public async createModelVersion(input: {
    modelId: number;
    version: string;
    artifactUri: string;
    status: 'DRAFT' | 'ACTIVE' | 'DEPRECATED';
  }): Promise<ModelVersionRecord> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO model_versions (model_id, version, artifact_uri, status)
       VALUES (?, ?, ?, ?)`,
      [input.modelId, input.version, input.artifactUri, input.status],
    );
    return {
      id: Number(res.insertId),
      ...input,
    };
  }

  public async findModelVersionById(versionId: number): Promise<ModelVersionRecord | null> {
    const [rows] = await this.pool.query<VersionRow[]>(
      `SELECT id, model_id, version, artifact_uri, status FROM model_versions WHERE id = ? LIMIT 1`,
      [versionId],
    );
    const r = rows[0];
    if (!r) {
      return null;
    }
    return {
      id: Number(r.id),
      modelId: Number(r.model_id),
      version: r.version,
      artifactUri: r.artifact_uri,
      status: r.status,
    };
  }

  public async createTrainingJob(input: {
    datasetId: number;
    baseModelId: number;
    configJson: Record<string, unknown>;
  }): Promise<ModelTrainingJob> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO model_training_jobs (dataset_id, base_model_id, config_json, status)
       VALUES (?, ?, ?, 'QUEUED')`,
      [input.datasetId, input.baseModelId, JSON.stringify(input.configJson)],
    );
    return {
      id: Number(res.insertId),
      datasetId: input.datasetId,
      baseModelId: input.baseModelId,
      configJson: input.configJson,
      status: 'QUEUED',
    };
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
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO model_evaluation_jobs (model_version_id, benchmark_id, result_json, status)
       VALUES (?, ?, ?, ?)`,
      [input.modelVersionId, input.benchmarkId, JSON.stringify(input.resultJson), input.status],
    );
    return {
      id: Number(res.insertId),
      modelVersionId: input.modelVersionId,
      benchmarkId: input.benchmarkId,
      resultJson: input.resultJson,
      status: input.status,
    };
  }

  public async hasPassedEvaluation(modelVersionId: number): Promise<boolean> {
    const [rows] = await this.pool.query<EvalPassRow[]>(
      `SELECT result_json FROM model_evaluation_jobs WHERE model_version_id = ? AND status = 'COMPLETED'`,
      [modelVersionId],
    );
    for (const row of rows) {
      if (!row.result_json) {
        continue;
      }
      const parsed =
        typeof row.result_json === 'string'
          ? (JSON.parse(row.result_json) as { passed?: boolean })
          : row.result_json;
      if (parsed.passed === true) {
        return true;
      }
    }
    return false;
  }

  public async createRelease(input: {
    modelVersionId: number;
    environment: ReleaseEnvironment;
    rolloutPercent: number;
  }): Promise<ModelReleaseRecord> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO model_release_records (model_version_id, environment, rollout_percent, status)
       VALUES (?, ?, ?, 'ACTIVE')`,
      [input.modelVersionId, input.environment, input.rolloutPercent],
    );
    return {
      id: Number(res.insertId),
      modelVersionId: input.modelVersionId,
      environment: input.environment,
      rolloutPercent: input.rolloutPercent,
      status: 'ACTIVE',
    };
  }

  public async findReleaseById(releaseId: number): Promise<ModelReleaseRecord | null> {
    const [rows] = await this.pool.query<ReleaseRow[]>(
      `SELECT id, model_version_id, environment, rollout_percent, status
       FROM model_release_records WHERE id = ? LIMIT 1`,
      [releaseId],
    );
    const r = rows[0];
    if (!r) {
      return null;
    }
    return {
      id: Number(r.id),
      modelVersionId: Number(r.model_version_id),
      environment: r.environment,
      rolloutPercent: Number(r.rollout_percent),
      status: r.status,
    };
  }

  public async markReleaseRolledBack(releaseId: number): Promise<ModelReleaseRecord> {
    await this.pool.query(
      `UPDATE model_release_records SET status = 'ROLLED_BACK', rollout_percent = 0 WHERE id = ?`,
      [releaseId],
    );
    const updated = await this.findReleaseById(releaseId);
    if (!updated) {
      throw new Error('Failed to load rolled back release');
    }
    return updated;
  }
}
