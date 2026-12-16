import type {
  AvatarAsset,
  AvatarAssetType,
  AvatarLicenseStatus,
  AvatarTask,
  AvatarTaskType,
  MediaMeetingReport,
  MediaRecording,
  MediaRoom,
  MediaRoomMember,
  MediaRoomType,
  MediaTranscriptSegment,
} from './media.types.js';

export interface MediaRepository {
  createRoom(input: {
    tenantId: number;
    roomName: string;
    title: string;
    roomType: MediaRoomType;
    recordingConsent: boolean;
    createdBy: number;
  }): Promise<MediaRoom>;
  findRoomById(tenantId: number, roomId: number): Promise<MediaRoom | null>;
  closeRoom?(tenantId: number, roomId: number): Promise<void>;
  registerTrack?(input: {
    roomId: number;
    memberId: number;
    trackType: 'audio' | 'video' | 'screen';
    trackRef: string;
  }): Promise<{
    id: number;
    roomId: number;
    memberId: number;
    trackType: string;
    trackRef: string;
  }>;
  upsertMember(input: {
    roomId: number;
    userId: number;
    identity: string;
    displayName: string;
  }): Promise<MediaRoomMember>;
  listMembers(roomId: number): Promise<MediaRoomMember[]>;
  setMemberMuted(roomId: number, userId: number, muted: boolean): Promise<void>;

  createRecording(roomId: number, storageKey: string): Promise<MediaRecording>;

  appendTranscript(input: {
    roomId: number;
    speakerId: string;
    startMs: number;
    endMs: number;
    content: string;
  }): Promise<MediaTranscriptSegment>;
  listTranscripts(roomId: number): Promise<MediaTranscriptSegment[]>;

  saveMeetingReport(input: {
    roomId: number;
    summary: string;
    decisions: string[];
    actions: Array<{ owner: string; task: string; sourceTranscriptId: number }>;
  }): Promise<MediaMeetingReport>;

  createAvatarAsset(input: {
    tenantId: number;
    name: string;
    assetType: AvatarAssetType;
    storageKey: string;
    licenseStatus: AvatarLicenseStatus;
  }): Promise<AvatarAsset>;
  findAvatarAssetById(tenantId: number, avatarId: number): Promise<AvatarAsset | null>;
  updateAvatarLicense(
    tenantId: number,
    avatarId: number,
    licenseStatus: AvatarLicenseStatus,
  ): Promise<AvatarAsset>;
  createAvatarTask(input: {
    tenantId: number;
    avatarId: number;
    scriptRef: string;
    taskType: AvatarTaskType;
  }): Promise<AvatarTask>;
}
