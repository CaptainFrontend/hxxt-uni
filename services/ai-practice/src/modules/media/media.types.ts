export type MediaRoomType = 'meeting' | 'classroom' | 'practice';
export type MediaRoomStatus = 'OPEN' | 'ENDED';
export type AvatarAssetType = '2d_video' | '3d_mesh' | 'live_stream';
export type AvatarLicenseStatus = 'PENDING' | 'AUTHORIZED' | 'REVOKED';
export type AvatarTaskType = 'pre_generated_video' | 'lip_sync_stream' | 'realtime_interactive';
export type AvatarTaskStatus = 'QUEUED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED';

export interface MediaRoom {
  id: number;
  tenantId: number;
  roomName: string;
  title: string;
  roomType: MediaRoomType;
  recordingConsent: boolean;
  status: MediaRoomStatus;
  createdBy: number;
}

export interface MediaRoomMember {
  id: number;
  roomId: number;
  userId: number;
  identity: string;
  displayName: string;
  muted: boolean;
}

export interface MediaRecording {
  id: number;
  roomId: number;
  storageKey: string;
  duration: number;
  status: 'RECORDING' | 'COMPLETED' | 'FAILED';
}

export interface MediaTranscriptSegment {
  id: number;
  roomId: number;
  speakerId: string;
  speakerName?: string;
  startMs: number;
  endMs: number;
  content: string;
}

export interface MediaMeetingReport {
  id: number;
  roomId: number;
  summary: string;
  decisions: string[];
  actions: Array<{ owner: string; task: string; sourceTranscriptId: number }>;
}

export interface AvatarAsset {
  id: number;
  tenantId: number;
  name: string;
  assetType: AvatarAssetType;
  storageKey: string;
  licenseStatus: AvatarLicenseStatus;
}

export interface AvatarTask {
  id: number;
  tenantId: number;
  avatarId: number;
  scriptRef: string;
  taskType: AvatarTaskType;
  status: AvatarTaskStatus;
}
