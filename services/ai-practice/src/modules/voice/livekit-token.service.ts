import { createHmac } from 'node:crypto';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { PracticeSessionRepository } from '../session/session.repository.js';

export interface LiveKitTokenResult {
  token: string;
  url: string;
  room_name: string;
  expires_at: string;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export class LiveKitTokenService {
  constructor(
    private readonly sessionRepo: PracticeSessionRepository,
    private readonly livekitUrl: string,
    private readonly apiKey: string,
    private readonly apiSecret: string,
    private readonly defaultTtlSeconds = 600,
  ) {}

  public async issueRoomToken(
    sessionNo: string,
    userId: number,
    ttlSeconds = this.defaultTtlSeconds,
  ): Promise<LiveKitTokenResult> {
    if (!this.livekitUrl || !this.apiKey || !this.apiSecret) {
      throw new AppError('LiveKit credentials are not configured', ErrorCode.INTERNAL_ERROR, 500);
    }

    const session = await this.sessionRepo.findSessionContext(sessionNo, userId);
    if (!session) {
      throw new AppError('Session not found or access denied', ErrorCode.NOT_FOUND, 404);
    }

    if (['COMPLETED', 'CANCELLED', 'FAILED'].includes(session.status)) {
      throw new AppError(
        `Session is ${session.status} and cannot start voice room`,
        ErrorCode.CONFLICT,
        409,
      );
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const expSec = nowSec + Math.min(Math.max(ttlSeconds, 60), 1800);
    const roomName = `practice_${session.sessionNo}`;
    const identity = `learner_${userId}`;

    const header = { alg: 'HS256', typ: 'JWT' };
    const payload = {
      iss: this.apiKey,
      sub: identity,
      iat: nowSec,
      nbf: nowSec,
      exp: expSec,
      name: identity,
      metadata: JSON.stringify({ session_no: session.sessionNo, user_id: userId }),
      video: {
        roomJoin: true,
        room: roomName,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
      },
    };

    const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
    const signature = createHmac('sha256', this.apiSecret).update(signingInput).digest();
    const token = `${signingInput}.${base64UrlEncode(signature)}`;

    return {
      token,
      url: this.livekitUrl,
      room_name: roomName,
      expires_at: new Date(expSec * 1000).toISOString(),
    };
  }
}
