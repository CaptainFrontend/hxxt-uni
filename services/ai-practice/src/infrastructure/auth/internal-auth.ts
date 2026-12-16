import { timingSafeEqual } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { AppError, ErrorCode } from '../../common/errors.js';

export function verifyInternalServiceSecret(request: FastifyRequest, expectedSecret: string): void {
  const provided = request.headers['x-service-secret'];
  if (typeof provided !== 'string' || provided.length === 0) {
    throw new AppError('Missing internal service credentials', ErrorCode.UNAUTHORIZED, 401);
  }

  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expectedSecret, 'utf8');

  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    throw new AppError('Invalid internal service credentials', ErrorCode.UNAUTHORIZED, 401);
  }
}
