import type {
  SceneDifficulty,
  SceneEvaluationReport,
  TranscriptMessageInput,
} from '../scenes/scene.types.js';

export type VadState = 'IDLE' | 'LISTENING' | 'SPEAKING' | 'INTERRUPTED';
export type RenderMode = 'avatar_video' | 'voice_only';

export interface AudioChunkPacket {
  seq: number;
  ptsMs: number;
  durationMs: number;
  textSegment: string;
  audioBase64: string;
  audioUrl?: string;
  mimeType?: string;
}

export interface SubtitleEvent {
  seq: number;
  speaker: 'user' | 'assistant';
  text: string;
  ptsMs: number;
  isFinal: boolean;
}

export interface AvSyncSnapshot {
  renderMode: RenderMode;
  degradedReason: string;
  avatarSessionId: string | null;
  webrtcTrackRef: string;
  queuedChunks: number;
  sentChunks: number;
  lastPtsMs: number;
  interruptCount: number;
}

export interface VideoSessionContext {
  sessionId: string;
  tenantId: number;
  userId: number;
  sceneCode: string;
  difficulty: SceneDifficulty;
  trainingType: string;
  avatarId: string;
  voiceId: string;
  roomId: number;
  roomName: string;
  livekitUrl: string;
  meetingToken: string;
  status: 'ACTIVE' | 'FINISHED';
  vadState: VadState;
  history: TranscriptMessageInput[];
  subtitles: SubtitleEvent[];
  avSync: AvSyncSnapshot;
  createdAt: string;
  updatedAt: string;
}

export interface VideoTurnResult {
  sessionId: string;
  turnCount: number;
  stageName: string;
  roleName: string;
  vagueAnswerDetected: boolean;
  shouldClose: boolean;
  aiReply: string;
  replyAudioBase64?: string;
  replyAudioMime?: string;
  expression: string;
  action: string;
  chunks: AudioChunkPacket[];
  subtitles: SubtitleEvent[];
  avSync: AvSyncSnapshot;
}

export interface VideoFinishResult {
  sessionId: string;
  status: 'FINISHED';
  report: SceneEvaluationReport;
}
