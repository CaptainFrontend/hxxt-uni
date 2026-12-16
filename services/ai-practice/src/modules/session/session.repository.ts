import type { RoleProfile } from '../role/role.types.js';
import type { ScenarioProfile } from '../scenario/scenario.types.js';

export type SessionStatus =
  'CREATED' | 'ACTIVE' | 'PAUSED' | 'FINISHING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export type InteractionMode = 'text' | 'voice';
export type SpeakerType = 'user' | 'assistant' | 'system';
export type MessageType = 'text' | 'audio' | 'transcript';

export interface SessionContextRecord {
  id: number;
  sessionNo: string;
  userId: number;
  courseId: number;
  scenarioId: number;
  roleId: number;
  interactionMode: InteractionMode;
  status: SessionStatus;
  totalTurns: number;
  promptVersion: number;
  contextSummary: string;
  role: RoleProfile;
  scenario: ScenarioProfile;
}

export interface PracticeMessageRecord {
  id: number;
  messageNo: string;
  sessionId: number;
  userId: number;
  speaker: SpeakerType;
  messageType: MessageType;
  content: string;
  audioUrl: string | null;
  audioDuration: number;
  sequence: number;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  traceId: string;
  createdAt: Date;
}

export interface AppendMessageInput {
  messageNo: string;
  sessionId: number;
  userId: number;
  speaker: SpeakerType;
  messageType: MessageType;
  content: string;
  audioUrl?: string | null;
  audioDuration?: number;
  sequence: number;
  provider?: string;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  traceId?: string;
}

export interface PracticeSessionRepository {
  findSessionContext(sessionNo: string, userId: number): Promise<SessionContextRecord | null>;
  updateSessionStatus(sessionId: number, status: SessionStatus): Promise<void>;
  listMessages(sessionId: number): Promise<PracticeMessageRecord[]>;
  getNextSequence(sessionId: number): Promise<number>;
  appendMessage(input: AppendMessageInput): Promise<PracticeMessageRecord>;
  updateTurnAndSummary(
    sessionId: number,
    totalTurns: number,
    contextSummary: string,
  ): Promise<void>;
}
