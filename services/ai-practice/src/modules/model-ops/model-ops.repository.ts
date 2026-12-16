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
} from './model-ops.types.js';

export interface ModelOpsRepository {
  createDataset(input: {
    name: string;
    datasetType: DatasetType;
    version: string;
    storageUri: string;
  }): Promise<ModelDataset>;
  findDatasetById(datasetId: number): Promise<ModelDataset | null>;

  addDatasetSample(input: {
    datasetId: number;
    sampleRef: string;
    qualityStatus: SampleQualityStatus;
  }): Promise<ModelDatasetSample>;
  countApprovedSamples(datasetId: number): Promise<number>;

  createModelVersion(input: {
    modelId: number;
    version: string;
    artifactUri: string;
    status: 'DRAFT' | 'ACTIVE' | 'DEPRECATED';
  }): Promise<ModelVersionRecord>;
  findModelVersionById(versionId: number): Promise<ModelVersionRecord | null>;

  createTrainingJob(input: {
    datasetId: number;
    baseModelId: number;
    configJson: Record<string, unknown>;
  }): Promise<ModelTrainingJob>;

  createEvaluationJob(input: {
    modelVersionId: number;
    benchmarkId: string;
    resultJson: {
      accuracy: number;
      safetyScore: number;
      passed: boolean;
      sampleCount: number;
    };
    status: string;
  }): Promise<ModelEvaluationJob>;
  hasPassedEvaluation(modelVersionId: number): Promise<boolean>;

  createRelease(input: {
    modelVersionId: number;
    environment: ReleaseEnvironment;
    rolloutPercent: number;
  }): Promise<ModelReleaseRecord>;
  findReleaseById(releaseId: number): Promise<ModelReleaseRecord | null>;
  markReleaseRolledBack(releaseId: number): Promise<ModelReleaseRecord>;
}
