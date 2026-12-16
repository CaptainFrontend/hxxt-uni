export type DatasetType = 'sft' | 'preference' | 'eval' | 'asr' | 'tts';
export type SampleQualityStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type TrainingJobStatus = 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';
export type FineTuneMethod = 'lora' | 'qlora' | 'full';
export type ReleaseEnvironment = 'local' | 'staging' | 'prod';
export type ReleaseStatus = 'ACTIVE' | 'ROLLED_BACK';

export interface ModelDataset {
  id: number;
  name: string;
  datasetType: DatasetType;
  version: string;
  storageUri: string;
}

export interface ModelDatasetSample {
  id: number;
  datasetId: number;
  sampleRef: string;
  qualityStatus: SampleQualityStatus;
  sanitizedPreview?: string;
}

export interface ModelVersionRecord {
  id: number;
  modelId: number;
  version: string;
  artifactUri: string;
  status: 'DRAFT' | 'ACTIVE' | 'DEPRECATED';
}

export interface ModelTrainingJob {
  id: number;
  datasetId: number;
  baseModelId: number;
  configJson: Record<string, unknown>;
  status: TrainingJobStatus;
  candidateVersion?: ModelVersionRecord;
}

export interface ModelEvaluationJob {
  id: number;
  modelVersionId: number;
  benchmarkId: string;
  resultJson: {
    accuracy: number;
    safetyScore: number;
    passed: boolean;
    sampleCount: number;
  };
  status: string;
}

export interface ModelReleaseRecord {
  id: number;
  modelVersionId: number;
  environment: ReleaseEnvironment;
  rolloutPercent: number;
  status: ReleaseStatus;
}
