import { describe, expect, it } from 'vitest';
import type { MediaRepository } from '../src/modules/media/media.repository.js';
import { MediaService } from '../src/modules/media/media.service.js';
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
} from '../src/modules/media/media.types.js';

class InMemoryMediaRepo implements MediaRepository {
  private seq = 1;
  private readonly rooms = new Map<number, MediaRoom>();
  private readonly members = new Map<number, MediaRoomMember[]>();
  private readonly transcripts = new Map<number, MediaTranscriptSegment[]>();
  private readonly avatars = new Map<number, AvatarAsset>();

  public async createRoom(input: {
    tenantId: number;
    roomName: string;
    title: string;
    roomType: MediaRoomType;
    recordingConsent: boolean;
    createdBy: number;
  }): Promise<MediaRoom> {
    const room: MediaRoom = { id: this.seq++, ...input, status: 'OPEN' };
    this.rooms.set(room.id, room);
    this.members.set(room.id, []);
    this.transcripts.set(room.id, []);
    return room;
  }

  public async findRoomById(tenantId: number, roomId: number): Promise<MediaRoom | null> {
    const r = this.rooms.get(roomId);
    return r && r.tenantId === tenantId ? r : null;
  }

  public async upsertMember(input: {
    roomId: number;
    userId: number;
    identity: string;
    displayName: string;
  }): Promise<MediaRoomMember> {
    const list = this.members.get(input.roomId) ?? [];
    const existing = list.find((m) => m.userId === input.userId);
    if (existing) {
      return existing;
    }
    const member: MediaRoomMember = { id: this.seq++, ...input, muted: false };
    list.push(member);
    this.members.set(input.roomId, list);
    return member;
  }

  public async listMembers(roomId: number): Promise<MediaRoomMember[]> {
    return this.members.get(roomId) ?? [];
  }

  public async setMemberMuted(): Promise<void> {}

  public async createRecording(roomId: number, storageKey: string): Promise<MediaRecording> {
    return { id: this.seq++, roomId, storageKey, duration: 0, status: 'RECORDING' };
  }

  public async appendTranscript(input: {
    roomId: number;
    speakerId: string;
    startMs: number;
    endMs: number;
    content: string;
  }): Promise<MediaTranscriptSegment> {
    const seg: MediaTranscriptSegment = { id: this.seq++, ...input };
    this.transcripts.get(input.roomId)?.push(seg);
    return seg;
  }

  public async listTranscripts(roomId: number): Promise<MediaTranscriptSegment[]> {
    return this.transcripts.get(roomId) ?? [];
  }

  public async saveMeetingReport(input: {
    roomId: number;
    summary: string;
    decisions: string[];
    actions: Array<{ owner: string; task: string; sourceTranscriptId: number }>;
  }): Promise<MediaMeetingReport> {
    return { id: this.seq++, ...input };
  }

  public async createAvatarAsset(input: {
    tenantId: number;
    name: string;
    assetType: AvatarAssetType;
    storageKey: string;
    licenseStatus: AvatarLicenseStatus;
  }): Promise<AvatarAsset> {
    const asset: AvatarAsset = { id: this.seq++, ...input };
    this.avatars.set(asset.id, asset);
    return asset;
  }

  public async findAvatarAssetById(
    tenantId: number,
    avatarId: number,
  ): Promise<AvatarAsset | null> {
    const a = this.avatars.get(avatarId);
    return a && a.tenantId === tenantId ? a : null;
  }

  public async updateAvatarLicense(
    tenantId: number,
    avatarId: number,
    licenseStatus: AvatarLicenseStatus,
  ): Promise<AvatarAsset> {
    const a = this.avatars.get(avatarId);
    if (!a || a.tenantId !== tenantId) {
      throw new Error('not found');
    }
    a.licenseStatus = licenseStatus;
    return a;
  }

  public async createAvatarTask(input: {
    tenantId: number;
    avatarId: number;
    scriptRef: string;
    taskType: AvatarTaskType;
  }): Promise<AvatarTask> {
    return { id: this.seq++, ...input, status: 'QUEUED' };
  }
}

describe('V2.0 Phase 5 — Multi-Party Meetings & Digital Human Licensing', () => {
  it('mints LiveKit tokens, enforces recording consent, maps track speakers and generates grounded minutes', async () => {
    const service = new MediaService(
      new InMemoryMediaRepo(),
      'ws://127.0.0.1:7880',
      'devkey',
      'local_dev_livekit_secret_key_123456',
    );

    // 1. 未授权录音的会议必须禁止录制
    const noConsentRoom = await service.createMeetingRoom({
      tenantId: 1,
      userId: 10,
      title: '教研周会',
      recordingConsent: false,
    });
    await expect(service.startRecording(1, noConsentRoom.id)).rejects.toThrow('未获得全员录音授权');

    // 2. 多人加入 + LiveKit Token 签发 + 轨道身份映射转录 + 会议纪要
    const room = await service.createMeetingRoom({
      tenantId: 1,
      userId: 10,
      title: '汇贤教研评审会',
      recordingConsent: true,
    });
    const host = await service.joinMeetingRoom({
      tenantId: 1,
      roomId: room.id,
      userId: 10,
      displayName: '张讲师',
    });
    const guest = await service.joinMeetingRoom({
      tenantId: 1,
      roomId: room.id,
      userId: 20,
      displayName: '李教研',
    });
    expect(host.meetingToken.split('.')).toHaveLength(3);
    expect(guest.member.identity).toBe('t1_u20');

    const rec = await service.startRecording(1, room.id);
    expect(rec.status).toBe('RECORDING');

    const t1 = await service.appendTranscript({
      tenantId: 1,
      roomId: room.id,
      speakerIdentity: host.member.identity,
      startMs: 1000,
      endMs: 5000,
      content: '我们决定下周全面启用新版评分标准。',
    });
    const t2 = await service.appendTranscript({
      tenantId: 1,
      roomId: room.id,
      speakerIdentity: guest.member.identity,
      startMs: 6000,
      endMs: 11000,
      content: '由我负责跟进教研题库导入工作。',
    });

    const minutes = await service.generateMeetingReport(1, room.id);
    expect(minutes.transcriptCount).toBe(2);
    expect(minutes.report.decisions[0]).toContain('张讲师');
    expect(minutes.report.actions[0]?.owner).toBe('李教研');
    expect(minutes.report.actions[0]?.sourceTranscriptId).toBe(t2.id);
    expect(t1.id).toBeGreaterThan(0);
  });

  it('blocks digital human generation until avatar asset license is AUTHORIZED', async () => {
    const service = new MediaService(
      new InMemoryMediaRepo(),
      'ws://127.0.0.1:7880',
      'devkey',
      'local_dev_livekit_secret_key_123456',
    );

    const asset = await service.createAvatarAsset({
      tenantId: 1,
      name: '汇贤虚拟女讲师A',
      assetType: '2d_video',
      storageKey: 'avatars/teacher-a.mp4',
      licenseStatus: 'PENDING',
    });

    await expect(
      service.createAvatarTask({
        tenantId: 1,
        avatarId: asset.id,
        scriptRef: '讲稿：第一章教学共情',
        taskType: 'pre_generated_video',
      }),
    ).rejects.toThrow('未经授权（AUTHORIZED）禁止生成');

    await service.updateAvatarLicense(1, asset.id, 'AUTHORIZED');
    const task = await service.createAvatarTask({
      tenantId: 1,
      avatarId: asset.id,
      scriptRef: '讲稿：第一章教学共情',
      taskType: 'pre_generated_video',
    });
    expect(task.status).toBe('QUEUED');
    expect(task.taskType).toBe('pre_generated_video');
  });
});
