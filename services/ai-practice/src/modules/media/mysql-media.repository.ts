import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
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
  MediaRoomStatus,
  MediaRoomType,
  MediaTranscriptSegment,
} from './media.types.js';

interface RoomRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  room_name: string;
  title: string;
  room_type: MediaRoomType;
  recording_consent: number;
  status: MediaRoomStatus;
  created_by: number;
}

interface MemberRow extends RowDataPacket {
  id: number;
  room_id: number;
  user_id: number;
  identity: string;
  display_name: string;
  muted: number;
}

interface TranscriptRow extends RowDataPacket {
  id: number;
  room_id: number;
  speaker_id: string;
  start_ms: number;
  end_ms: number;
  content: string;
}

interface AvatarRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  name: string;
  asset_type: AvatarAssetType;
  storage_key: string;
  license_status: AvatarLicenseStatus;
}

export class MysqlMediaRepository implements MediaRepository {
  public constructor(private readonly pool: Pool) {}

  public async createRoom(input: {
    tenantId: number;
    roomName: string;
    title: string;
    roomType: MediaRoomType;
    recordingConsent: boolean;
    createdBy: number;
  }): Promise<MediaRoom> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO media_rooms (tenant_id, room_name, title, room_type, recording_consent, status, created_by)
       VALUES (?, ?, ?, ?, ?, 'OPEN', ?)`,
      [
        input.tenantId,
        input.roomName,
        input.title,
        input.roomType,
        input.recordingConsent ? 1 : 0,
        input.createdBy,
      ],
    );
    return {
      id: Number(res.insertId),
      ...input,
      status: 'OPEN',
    };
  }

  public async findRoomById(tenantId: number, roomId: number): Promise<MediaRoom | null> {
    const [rows] = await this.pool.query<RoomRow[]>(
      `SELECT id, tenant_id, room_name, title, room_type, recording_consent, status, created_by
       FROM media_rooms
       WHERE id = ? AND tenant_id = ?
       LIMIT 1`,
      [roomId, tenantId],
    );
    const r = rows[0];
    if (!r) {
      return null;
    }
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      roomName: r.room_name,
      title: r.title,
      roomType: r.room_type,
      recordingConsent: Number(r.recording_consent) === 1,
      status: r.status,
      createdBy: Number(r.created_by),
    };
  }

  public async closeRoom(tenantId: number, roomId: number): Promise<void> {
    await this.pool.query(
      `UPDATE media_rooms SET status = 'ENDED', ended_at = NOW() WHERE id = ? AND tenant_id = ?`,
      [roomId, tenantId],
    );
  }

  public async registerTrack(input: {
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
  }> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO media_tracks (room_id, member_id, track_type, track_ref)
       VALUES (?, ?, ?, ?)`,
      [input.roomId, input.memberId, input.trackType, input.trackRef],
    );
    return {
      id: Number(res.insertId),
      roomId: input.roomId,
      memberId: input.memberId,
      trackType: input.trackType,
      trackRef: input.trackRef,
    };
  }

  public async upsertMember(input: {
    roomId: number;
    userId: number;
    identity: string;
    displayName: string;
  }): Promise<MediaRoomMember> {
    await this.pool.query(
      `INSERT INTO media_room_members (room_id, user_id, identity, display_name, muted)
       VALUES (?, ?, ?, ?, 0)
       ON DUPLICATE KEY UPDATE
         identity = VALUES(identity),
         display_name = VALUES(display_name),
         left_at = NULL`,
      [input.roomId, input.userId, input.identity, input.displayName],
    );
    const [rows] = await this.pool.query<MemberRow[]>(
      `SELECT id, room_id, user_id, identity, display_name, muted
       FROM media_room_members
       WHERE room_id = ? AND user_id = ?
       LIMIT 1`,
      [input.roomId, input.userId],
    );
    const r = rows[0];
    if (!r) {
      throw new Error('Failed to load room member');
    }
    return {
      id: Number(r.id),
      roomId: Number(r.room_id),
      userId: Number(r.user_id),
      identity: r.identity,
      displayName: r.display_name,
      muted: Number(r.muted) === 1,
    };
  }

  public async listMembers(roomId: number): Promise<MediaRoomMember[]> {
    const [rows] = await this.pool.query<MemberRow[]>(
      `SELECT id, room_id, user_id, identity, display_name, muted
       FROM media_room_members
       WHERE room_id = ?`,
      [roomId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      roomId: Number(r.room_id),
      userId: Number(r.user_id),
      identity: r.identity,
      displayName: r.display_name,
      muted: Number(r.muted) === 1,
    }));
  }

  public async setMemberMuted(roomId: number, userId: number, muted: boolean): Promise<void> {
    await this.pool.query(
      `UPDATE media_room_members SET muted = ? WHERE room_id = ? AND user_id = ?`,
      [muted ? 1 : 0, roomId, userId],
    );
  }

  public async createRecording(roomId: number, storageKey: string): Promise<MediaRecording> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO media_recordings (room_id, storage_key, duration, status)
       VALUES (?, ?, 0, 'RECORDING')`,
      [roomId, storageKey],
    );
    return {
      id: Number(res.insertId),
      roomId,
      storageKey,
      duration: 0,
      status: 'RECORDING',
    };
  }

  public async appendTranscript(input: {
    roomId: number;
    speakerId: string;
    startMs: number;
    endMs: number;
    content: string;
  }): Promise<MediaTranscriptSegment> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO media_transcripts (room_id, speaker_id, start_ms, end_ms, content)
       VALUES (?, ?, ?, ?, ?)`,
      [input.roomId, input.speakerId, input.startMs, input.endMs, input.content],
    );
    return {
      id: Number(res.insertId),
      ...input,
    };
  }

  public async listTranscripts(roomId: number): Promise<MediaTranscriptSegment[]> {
    const [rows] = await this.pool.query<TranscriptRow[]>(
      `SELECT id, room_id, speaker_id, start_ms, end_ms, content
       FROM media_transcripts
       WHERE room_id = ?
       ORDER BY start_ms ASC, id ASC`,
      [roomId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      roomId: Number(r.room_id),
      speakerId: r.speaker_id,
      startMs: Number(r.start_ms),
      endMs: Number(r.end_ms),
      content: r.content,
    }));
  }

  public async saveMeetingReport(input: {
    roomId: number;
    summary: string;
    decisions: string[];
    actions: Array<{ owner: string; task: string; sourceTranscriptId: number }>;
  }): Promise<MediaMeetingReport> {
    await this.pool.query(
      `INSERT INTO media_meeting_reports (room_id, summary, decisions_json, actions_json)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         summary = VALUES(summary),
         decisions_json = VALUES(decisions_json),
         actions_json = VALUES(actions_json)`,
      [input.roomId, input.summary, JSON.stringify(input.decisions), JSON.stringify(input.actions)],
    );
    const [rows] = await this.pool.query<Array<RowDataPacket & { id: number }>>(
      `SELECT id FROM media_meeting_reports WHERE room_id = ? LIMIT 1`,
      [input.roomId],
    );
    return {
      id: Number(rows[0]?.id ?? 0),
      ...input,
    };
  }

  public async createAvatarAsset(input: {
    tenantId: number;
    name: string;
    assetType: AvatarAssetType;
    storageKey: string;
    licenseStatus: AvatarLicenseStatus;
  }): Promise<AvatarAsset> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO avatar_assets (tenant_id, name, asset_type, storage_key, license_status)
       VALUES (?, ?, ?, ?, ?)`,
      [input.tenantId, input.name, input.assetType, input.storageKey, input.licenseStatus],
    );
    return {
      id: Number(res.insertId),
      ...input,
    };
  }

  public async findAvatarAssetById(
    tenantId: number,
    avatarId: number,
  ): Promise<AvatarAsset | null> {
    const [rows] = await this.pool.query<AvatarRow[]>(
      `SELECT id, tenant_id, name, asset_type, storage_key, license_status
       FROM avatar_assets
       WHERE id = ? AND tenant_id = ?
       LIMIT 1`,
      [avatarId, tenantId],
    );
    const r = rows[0];
    if (!r) {
      return null;
    }
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      name: r.name,
      assetType: r.asset_type,
      storageKey: r.storage_key,
      licenseStatus: r.license_status,
    };
  }

  public async updateAvatarLicense(
    tenantId: number,
    avatarId: number,
    licenseStatus: AvatarLicenseStatus,
  ): Promise<AvatarAsset> {
    await this.pool.query(
      `UPDATE avatar_assets SET license_status = ? WHERE id = ? AND tenant_id = ?`,
      [licenseStatus, avatarId, tenantId],
    );
    const found = await this.findAvatarAssetById(tenantId, avatarId);
    if (!found) {
      throw new Error('Failed to load updated avatar asset');
    }
    return found;
  }

  public async createAvatarTask(input: {
    tenantId: number;
    avatarId: number;
    scriptRef: string;
    taskType: AvatarTaskType;
  }): Promise<AvatarTask> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO avatar_tasks (tenant_id, avatar_id, script_ref, task_type, status)
       VALUES (?, ?, ?, ?, 'QUEUED')`,
      [input.tenantId, input.avatarId, input.scriptRef, input.taskType],
    );
    return {
      id: Number(res.insertId),
      ...input,
      status: 'QUEUED',
    };
  }
}
