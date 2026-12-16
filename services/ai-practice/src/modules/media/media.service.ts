import crypto from 'node:crypto';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { MediaRepository } from './media.repository.js';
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

export class MediaService {
  public constructor(
    private readonly repo: MediaRepository,
    private readonly livekitUrl: string,
    private readonly livekitApiKey: string,
    private readonly livekitApiSecret: string,
  ) {}

  public async createMeetingRoom(input: {
    tenantId: number;
    userId: number;
    title: string;
    roomType?: MediaRoomType;
    recordingConsent?: boolean;
  }): Promise<MediaRoom> {
    const roomName = `hxxt_t${input.tenantId}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    return this.repo.createRoom({
      tenantId: input.tenantId,
      roomName,
      title: input.title.trim(),
      roomType: input.roomType ?? 'meeting',
      recordingConsent: Boolean(input.recordingConsent),
      createdBy: input.userId,
    });
  }

  public async joinMeetingRoom(input: {
    tenantId: number;
    roomId: number;
    userId: number;
    displayName: string;
  }): Promise<{
    room: MediaRoom;
    member: MediaRoomMember;
    livekitUrl: string;
    meetingToken: string;
    expiresAt: string;
  }> {
    const room = await this.repo.findRoomById(input.tenantId, input.roomId);
    if (!room) {
      throw new AppError('会议房间不存在或无权访问', ErrorCode.NOT_FOUND, 404);
    }
    if (room.status !== 'OPEN') {
      throw new AppError('会议已结束，无法加入', ErrorCode.CONFLICT, 409);
    }

    const identity = `t${input.tenantId}_u${input.userId}`;
    const member = await this.repo.upsertMember({
      roomId: room.id,
      userId: input.userId,
      identity,
      displayName: input.displayName,
    });

    if (!this.livekitApiKey || !this.livekitApiSecret || !this.livekitUrl) {
      throw new AppError('LiveKit 服务未配置，无法签发会议凭证', ErrorCode.INTERNAL_ERROR, 503);
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const ttlSeconds = 3600;
    const expSec = nowSec + ttlSeconds;
    const encodeB64Url = (val: Buffer | string): string =>
      (typeof val === 'string' ? Buffer.from(val, 'utf8') : val)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

    const header = encodeB64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = encodeB64Url(
      JSON.stringify({
        iss: this.livekitApiKey,
        sub: identity,
        iat: nowSec,
        nbf: nowSec,
        exp: expSec,
        name: input.displayName,
        video: {
          room: room.roomName,
          roomJoin: true,
          canPublish: true,
          canSubscribe: true,
          canPublishData: true,
        },
      }),
    );
    const signingInput = `${header}.${payload}`;
    const sig = encodeB64Url(
      crypto.createHmac('sha256', this.livekitApiSecret).update(signingInput).digest(),
    );

    return {
      room,
      member,
      livekitUrl: this.livekitUrl,
      meetingToken: `${signingInput}.${sig}`,
      expiresAt: new Date(expSec * 1000).toISOString(),
    };
  }

  public async closeMeetingRoom(
    tenantId: number,
    roomId: number,
  ): Promise<{ roomId: number; status: 'ENDED' }> {
    const room = await this.repo.findRoomById(tenantId, roomId);
    if (!room) {
      throw new AppError('会议房间不存在或无权关闭', ErrorCode.NOT_FOUND, 404);
    }
    if (this.repo.closeRoom) {
      await this.repo.closeRoom(tenantId, roomId);
    }
    return { roomId, status: 'ENDED' };
  }

  public async issueReconnectToken(input: {
    tenantId: number;
    roomId: number;
    userId: number;
    displayName: string;
  }): Promise<{
    roomName: string;
    livekitUrl: string;
    meetingToken: string;
    expiresAt: string;
    reconnectPolicy: { maxRetries: number; backoffMs: number[] };
  }> {
    const joined = await this.joinMeetingRoom(input);
    return {
      roomName: joined.room.roomName,
      livekitUrl: joined.livekitUrl,
      meetingToken: joined.meetingToken,
      expiresAt: joined.expiresAt,
      reconnectPolicy: {
        maxRetries: 5,
        backoffMs: [500, 1000, 2000, 4000, 8000],
      },
    };
  }

  public async registerMediaTrack(input: {
    tenantId: number;
    roomId: number;
    userId: number;
    trackType: 'audio' | 'video' | 'screen';
    trackRef: string;
  }): Promise<{
    id: number;
    roomId: number;
    memberId: number;
    trackType: string;
    trackRef: string;
  }> {
    const room = await this.repo.findRoomById(input.tenantId, input.roomId);
    if (!room || room.status !== 'OPEN') {
      throw new AppError('会议房间不存在或已结束', ErrorCode.NOT_FOUND, 404);
    }
    const members = await this.repo.listMembers(room.id);
    const member = members.find((m) => m.userId === input.userId);
    if (!member) {
      throw new AppError('未加入该房间，禁止发布音视频轨道', ErrorCode.FORBIDDEN, 403);
    }
    if (!this.repo.registerTrack) {
      return {
        id: 0,
        roomId: room.id,
        memberId: member.id,
        trackType: input.trackType,
        trackRef: input.trackRef,
      };
    }
    return this.repo.registerTrack({
      roomId: room.id,
      memberId: member.id,
      trackType: input.trackType,
      trackRef: input.trackRef,
    });
  }

  public async startRecording(tenantId: number, roomId: number): Promise<MediaRecording> {
    const room = await this.repo.findRoomById(tenantId, roomId);
    if (!room) {
      throw new AppError('会议房间不存在', ErrorCode.NOT_FOUND, 404);
    }
    if (!room.recordingConsent) {
      throw new AppError(
        '该会议未获得全员录音授权（recording_consent=false），禁止开启录制',
        ErrorCode.FORBIDDEN,
        403,
      );
    }
    const storageKey = `recordings/t${tenantId}/${room.roomName}/${Date.now()}.mp4`;
    return this.repo.createRecording(room.id, storageKey);
  }

  public async appendTranscript(input: {
    tenantId: number;
    roomId: number;
    speakerIdentity: string;
    startMs: number;
    endMs: number;
    content: string;
  }): Promise<MediaTranscriptSegment> {
    const room = await this.repo.findRoomById(input.tenantId, input.roomId);
    if (!room) {
      throw new AppError('会议房间不存在', ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.appendTranscript({
      roomId: room.id,
      speakerId: input.speakerIdentity,
      startMs: input.startMs,
      endMs: input.endMs,
      content: input.content.trim(),
    });
  }

  public async generateMeetingReport(
    tenantId: number,
    roomId: number,
  ): Promise<{ report: MediaMeetingReport; transcriptCount: number }> {
    const room = await this.repo.findRoomById(tenantId, roomId);
    if (!room) {
      throw new AppError('会议房间不存在', ErrorCode.NOT_FOUND, 404);
    }
    const members = await this.repo.listMembers(room.id);
    const memberNameMap = new Map<string, string>();
    for (const m of members) {
      memberNameMap.set(m.identity, m.displayName || m.identity);
    }

    const transcripts = await this.repo.listTranscripts(room.id);
    if (transcripts.length === 0) {
      throw new AppError('会议尚无转录记录，无法生成纪要', ErrorCode.BAD_REQUEST, 400);
    }

    const decisions: string[] = [];
    const actions: Array<{ owner: string; task: string; sourceTranscriptId: number }> = [];

    for (const seg of transcripts) {
      const speakerName = memberNameMap.get(seg.speakerId) ?? seg.speakerId;
      if (
        seg.content.includes('决定') ||
        seg.content.includes('结论') ||
        seg.content.includes('确定')
      ) {
        decisions.push(`[${speakerName}] ${seg.content}`);
      }
      if (
        seg.content.includes('负责') ||
        seg.content.includes('跟进') ||
        seg.content.includes('待办')
      ) {
        actions.push({
          owner: speakerName,
          task: seg.content,
          sourceTranscriptId: seg.id,
        });
      }
    }

    const summary = `会议《${room.title || room.roomName}》共记录 ${transcripts.length} 条轨道发言转录，参与成员 ${members.length} 人。`;
    const report = await this.repo.saveMeetingReport({
      roomId: room.id,
      summary,
      decisions,
      actions,
    });
    return { report, transcriptCount: transcripts.length };
  }

  public async createAvatarAsset(input: {
    tenantId: number;
    name: string;
    assetType?: AvatarAssetType;
    storageKey?: string;
    licenseStatus?: AvatarLicenseStatus;
  }): Promise<AvatarAsset> {
    return this.repo.createAvatarAsset({
      tenantId: input.tenantId,
      name: input.name.trim(),
      assetType: input.assetType ?? '2d_video',
      storageKey: input.storageKey ?? '',
      licenseStatus: input.licenseStatus ?? 'PENDING',
    });
  }

  public async updateAvatarLicense(
    tenantId: number,
    avatarId: number,
    licenseStatus: AvatarLicenseStatus,
  ): Promise<AvatarAsset> {
    const asset = await this.repo.findAvatarAssetById(tenantId, avatarId);
    if (!asset) {
      throw new AppError('数字人形象资产不存在', ErrorCode.NOT_FOUND, 404);
    }
    return this.repo.updateAvatarLicense(tenantId, avatarId, licenseStatus);
  }

  public async createAvatarTask(input: {
    tenantId: number;
    avatarId: number;
    scriptRef: string;
    taskType?: AvatarTaskType;
  }): Promise<AvatarTask> {
    const asset = await this.repo.findAvatarAssetById(input.tenantId, input.avatarId);
    if (!asset) {
      throw new AppError('数字人形象资产不存在', ErrorCode.NOT_FOUND, 404);
    }
    if (asset.licenseStatus !== 'AUTHORIZED') {
      throw new AppError(
        `数字人形象授权状态为 ${asset.licenseStatus}，未经授权（AUTHORIZED）禁止生成视频或实时驱动`,
        ErrorCode.FORBIDDEN,
        403,
      );
    }
    return this.repo.createAvatarTask({
      tenantId: input.tenantId,
      avatarId: asset.id,
      scriptRef: input.scriptRef,
      taskType: input.taskType ?? 'pre_generated_video',
    });
  }
}
