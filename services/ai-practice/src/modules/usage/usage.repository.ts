export type UsageType = 'llm' | 'stt' | 'tts' | 'realtime';

export interface UsageRecord {
  id: number;
  sessionId: number;
  userId: number;
  provider: string;
  model: string;
  usageType: UsageType;
  inputUnits: number;
  outputUnits: number;
  cost: number;
  currency: string;
  requestId: string;
  createdAt: Date;
}

export interface RecordUsageInput {
  sessionId: number;
  userId: number;
  provider: string;
  model: string;
  usageType: UsageType;
  inputUnits: number;
  outputUnits: number;
  cost: number;
  currency: string;
  requestId: string;
}

export interface UsageRepository {
  findByRequestId(requestId: string): Promise<UsageRecord | null>;
  insert(input: RecordUsageInput): Promise<UsageRecord>;
  listBySessionId(sessionId: number): Promise<UsageRecord[]>;
}
