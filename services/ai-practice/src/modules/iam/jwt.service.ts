import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { AppError, ErrorCode } from '../../common/errors.js';

export interface IamTokenPayload {
  sub: string;
  uid: number;
  username: string;
  tid: number;
  roles: string[];
  type: 'access' | 'refresh';
  jti: string;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export class IamJwtService {
  private readonly revokedJtis = new Map<string, number>();

  constructor(
    private readonly secret: string,
    private readonly accessTtlSeconds = 7200,
    private readonly refreshTtlSeconds = 86400 * 7,
  ) {}

  public issueTokenPair(input: {
    userId: number;
    username: string;
    tenantId: number;
    roles: string[];
  }): { accessToken: string; refreshToken: string; expiresIn: number } {
    const accessToken = this.sign({
      userId: input.userId,
      username: input.username,
      tenantId: input.tenantId,
      roles: input.roles,
      type: 'access',
      ttlSeconds: this.accessTtlSeconds,
    });
    const refreshToken = this.sign({
      userId: input.userId,
      username: input.username,
      tenantId: input.tenantId,
      roles: input.roles,
      type: 'refresh',
      ttlSeconds: this.refreshTtlSeconds,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.accessTtlSeconds,
    };
  }

  public verify(token: string, expectedType: 'access' | 'refresh' = 'access'): IamTokenPayload {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new AppError('Invalid JWT format', ErrorCode.UNAUTHORIZED, 401);
    }
    const [headerB64, payloadB64, sigB64] = parts;
    if (!headerB64 || !payloadB64 || !sigB64) {
      throw new AppError('Invalid JWT structure', ErrorCode.UNAUTHORIZED, 401);
    }

    const expectedSig = base64UrlEncode(
      createHmac('sha256', this.secret).update(`${headerB64}.${payloadB64}`).digest(),
    );

    const a = Buffer.from(sigB64, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new AppError('Invalid JWT signature', ErrorCode.UNAUTHORIZED, 401);
    }

    const payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as IamTokenPayload;

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.exp <= nowSec) {
      throw new AppError('Token expired', ErrorCode.UNAUTHORIZED, 401);
    }
    if (payload.type !== expectedType) {
      throw new AppError(
        `Invalid token type: expected ${expectedType}`,
        ErrorCode.UNAUTHORIZED,
        401,
      );
    }
    if (this.revokedJtis.has(payload.jti)) {
      throw new AppError('Token has been revoked', ErrorCode.UNAUTHORIZED, 401);
    }

    return payload;
  }

  public revoke(jti: string, expSec: number): void {
    this.revokedJtis.set(jti, expSec);
    // Prune expired revocations opportunistically
    const nowSec = Math.floor(Date.now() / 1000);
    for (const [key, expiry] of this.revokedJtis.entries()) {
      if (expiry <= nowSec) {
        this.revokedJtis.delete(key);
      }
    }
  }

  private sign(input: {
    userId: number;
    username: string;
    tenantId: number;
    roles: string[];
    type: 'access' | 'refresh';
    ttlSeconds: number;
  }): string {
    const nowSec = Math.floor(Date.now() / 1000);
    const header = { alg: 'HS256', typ: 'JWT' };
    const payload: IamTokenPayload = {
      sub: String(input.userId),
      uid: input.userId,
      username: input.username,
      tid: input.tenantId,
      roles: input.roles,
      type: input.type,
      jti: randomUUID(),
      iat: nowSec,
      exp: nowSec + input.ttlSeconds,
    };

    const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
    const signature = base64UrlEncode(
      createHmac('sha256', this.secret).update(signingInput).digest(),
    );
    return `${signingInput}.${signature}`;
  }
}
