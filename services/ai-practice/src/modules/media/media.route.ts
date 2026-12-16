import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { MediaService } from './media.service.js';

const createRoomSchema = z.object({
  title: z.string().min(1).max(160),
  room_type: z.enum(['meeting', 'classroom', 'practice']).optional(),
  recording_consent: z.boolean().optional(),
});

const joinRoomSchema = z.object({
  display_name: z.string().min(1).max(100).optional(),
});

const appendTranscriptSchema = z.object({
  speaker_identity: z.string().min(1).max(128).optional(),
  start_ms: z.coerce.number().int().min(0),
  end_ms: z.coerce.number().int().min(0),
  content: z.string().min(1),
});

const createAvatarSchema = z.object({
  name: z.string().min(1).max(120),
  asset_type: z.enum(['2d_video', '3d_mesh', 'live_stream']).optional(),
  storage_key: z.string().max(255).optional(),
  license_status: z.enum(['PENDING', 'AUTHORIZED', 'REVOKED']).optional(),
});

const updateLicenseSchema = z.object({
  license_status: z.enum(['PENDING', 'AUTHORIZED', 'REVOKED']),
});

const createAvatarTaskSchema = z.object({
  avatar_id: z.coerce.number().int().positive(),
  script_ref: z.string().min(1),
  task_type: z.enum(['pre_generated_video', 'lip_sync_stream', 'realtime_interactive']).optional(),
});

export function registerMediaRoutes(
  app: FastifyInstance,
  mediaService: MediaService,
  iamService: IamService,
): void {
  app.post('/api/v2/media/rooms', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = createRoomSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`创建会议参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const room = await mediaService.createMeetingRoom({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      title: parsed.data.title,
      roomType: parsed.data.room_type,
      recordingConsent: parsed.data.recording_consent,
    });
    return reply.send({ code: 0, message: 'success', data: room });
  });

  app.post<{ Params: { id: string } }>('/api/v2/media/rooms/:id/join', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const roomId = Number(request.params.id);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      throw new AppError('无效的房间 ID', ErrorCode.BAD_REQUEST, 400);
    }
    const parsed = joinRoomSchema.safeParse(request.body ?? {});
    const res = await mediaService.joinMeetingRoom({
      tenantId: ctx.tenantId,
      roomId,
      userId: ctx.userId,
      displayName:
        parsed.success && parsed.data.display_name ? parsed.data.display_name : ctx.username,
    });
    return reply.send({ code: 0, message: 'success', data: res });
  });

  app.post<{ Params: { id: string } }>('/api/v2/media/rooms/:id/close', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const roomId = Number(request.params.id);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      throw new AppError('无效的房间 ID', ErrorCode.BAD_REQUEST, 400);
    }
    const res = await mediaService.closeMeetingRoom(ctx.tenantId, roomId);
    return reply.send({ code: 0, message: 'success', data: res });
  });

  app.post<{ Params: { id: string } }>(
    '/api/v2/media/rooms/:id/reconnect-token',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const roomId = Number(request.params.id);
      if (!Number.isInteger(roomId) || roomId <= 0) {
        throw new AppError('无效的房间 ID', ErrorCode.BAD_REQUEST, 400);
      }
      const res = await mediaService.issueReconnectToken({
        tenantId: ctx.tenantId,
        roomId,
        userId: ctx.userId,
        displayName: ctx.username,
      });
      return reply.send({ code: 0, message: 'success', data: res });
    },
  );

  app.post<{ Params: { id: string } }>('/api/v2/media/rooms/:id/tracks', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const roomId = Number(request.params.id);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      throw new AppError('无效的房间 ID', ErrorCode.BAD_REQUEST, 400);
    }
    const body = (request.body ?? {}) as {
      track_type?: 'audio' | 'video' | 'screen';
      track_ref?: string;
    };
    if (
      !body.track_type ||
      !['audio', 'video', 'screen'].includes(body.track_type) ||
      !body.track_ref
    ) {
      throw new AppError('轨道参数无效', ErrorCode.BAD_REQUEST, 400);
    }
    const res = await mediaService.registerMediaTrack({
      tenantId: ctx.tenantId,
      roomId,
      userId: ctx.userId,
      trackType: body.track_type,
      trackRef: body.track_ref,
    });
    return reply.send({ code: 0, message: 'success', data: res });
  });

  app.post<{ Params: { id: string } }>(
    '/api/v2/media/rooms/:id/recordings',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const roomId = Number(request.params.id);
      if (!Number.isInteger(roomId) || roomId <= 0) {
        throw new AppError('无效的房间 ID', ErrorCode.BAD_REQUEST, 400);
      }
      const rec = await mediaService.startRecording(ctx.tenantId, roomId);
      return reply.send({ code: 0, message: 'success', data: rec });
    },
  );

  app.post<{ Params: { id: string } }>(
    '/api/v2/media/rooms/:id/transcripts',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const roomId = Number(request.params.id);
      if (!Number.isInteger(roomId) || roomId <= 0) {
        throw new AppError('无效的房间 ID', ErrorCode.BAD_REQUEST, 400);
      }
      const parsed = appendTranscriptSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`转录参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const seg = await mediaService.appendTranscript({
        tenantId: ctx.tenantId,
        roomId,
        speakerIdentity: parsed.data.speaker_identity ?? `t${ctx.tenantId}_u${ctx.userId}`,
        startMs: parsed.data.start_ms,
        endMs: parsed.data.end_ms,
        content: parsed.data.content,
      });
      return reply.send({ code: 0, message: 'success', data: seg });
    },
  );

  app.post<{ Params: { id: string } }>('/api/v2/media/rooms/:id/report', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const roomId = Number(request.params.id);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      throw new AppError('无效的房间 ID', ErrorCode.BAD_REQUEST, 400);
    }
    const res = await mediaService.generateMeetingReport(ctx.tenantId, roomId);
    return reply.send({ code: 0, message: 'success', data: res });
  });

  app.post('/api/v2/avatars/assets', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = createAvatarSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`数字人资产参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const asset = await mediaService.createAvatarAsset({
      tenantId: ctx.tenantId,
      name: parsed.data.name,
      assetType: parsed.data.asset_type,
      storageKey: parsed.data.storage_key,
      licenseStatus: parsed.data.license_status,
    });
    return reply.send({ code: 0, message: 'success', data: asset });
  });

  app.post<{ Params: { id: string } }>(
    '/api/v2/avatars/assets/:id/license',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const avatarId = Number(request.params.id);
      if (!Number.isInteger(avatarId) || avatarId <= 0) {
        throw new AppError('无效的数字人 ID', ErrorCode.BAD_REQUEST, 400);
      }
      const parsed = updateLicenseSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`授权状态参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const asset = await mediaService.updateAvatarLicense(
        ctx.tenantId,
        avatarId,
        parsed.data.license_status,
      );
      return reply.send({ code: 0, message: 'success', data: asset });
    },
  );

  app.post('/api/v2/avatars/tasks', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = createAvatarTaskSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`数字人任务参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const task = await mediaService.createAvatarTask({
      tenantId: ctx.tenantId,
      avatarId: parsed.data.avatar_id,
      scriptRef: parsed.data.script_ref,
      taskType: parsed.data.task_type,
    });
    return reply.send({ code: 0, message: 'success', data: task });
  });
}
