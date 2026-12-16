import type { FastifyRequest } from 'fastify';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from './iam.service.js';
import type { IamAuthContext } from './iam.types.js';

export function extractBearerToken(request: FastifyRequest): string {
  const raw = request.headers.authorization;
  if (!raw || typeof raw !== 'string') {
    throw new AppError('缺少身份认证凭证', ErrorCode.UNAUTHORIZED, 401);
  }
  return raw.replace(/^bearer\s+/i, '').trim();
}

export async function authenticateIamRequest(
  request: FastifyRequest,
  iamService: IamService,
  requiredPermission?: string,
): Promise<IamAuthContext> {
  const token = extractBearerToken(request);
  const rawTenantHeader = request.headers['x-tenant-id'];
  const requestedTenantId =
    typeof rawTenantHeader === 'string' && rawTenantHeader.trim() !== ''
      ? Number(rawTenantHeader)
      : undefined;

  if (
    requestedTenantId !== undefined &&
    (!Number.isInteger(requestedTenantId) || requestedTenantId <= 0)
  ) {
    throw new AppError('无效的 X-Tenant-Id 请求头', ErrorCode.BAD_REQUEST, 400);
  }

  const ctx = await iamService.resolveAuthContext(token, requestedTenantId);

  if (requiredPermission && !ctx.permissions.includes(requiredPermission)) {
    throw new AppError(`缺少操作权限: ${requiredPermission}`, ErrorCode.FORBIDDEN, 403);
  }

  return ctx;
}
