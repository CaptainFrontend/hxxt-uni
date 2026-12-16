import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import { verifyInternalServiceSecret } from '../../infrastructure/auth/internal-auth.js';
import type { IamService } from './iam.service.js';
import { authenticateIamRequest, extractBearerToken } from './tenant-auth.middleware.js';

const registerSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(6).max(128),
  nickname: z.string().max(100).optional(),
  tenant_id: z.coerce.number().int().positive().optional(),
});

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  tenant_id: z.coerce.number().int().positive().optional(),
  device: z.string().max(120).optional(),
});

const refreshSchema = z.object({
  refresh_token: z.string().min(1),
});

const switchTenantSchema = z.object({
  tenant_id: z.coerce.number().int().positive(),
});

const createTenantSchema = z.object({
  name: z.string().min(1).max(120),
  code: z.string().min(2).max(64),
  tenant_type: z.enum(['personal', 'enterprise']).optional(),
});

const createOrgSchema = z.object({
  parent_id: z.coerce.number().int().min(0).optional(),
  name: z.string().min(1).max(120),
  org_type: z.string().max(32).optional(),
});

const assignRoleSchema = z.object({
  user_id: z.coerce.number().int().positive(),
  role_code: z.string().min(1).max(64),
  org_id: z.coerce.number().int().min(0).optional(),
});

export function registerIamRoutes(
  app: FastifyInstance,
  iamService: IamService,
  internalSecret?: string,
): void {
  app.post('/api/v2/iam/auth/register', async (request) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.message, ErrorCode.BAD_REQUEST, 400);
    }
    const data = await iamService.register({
      username: parsed.data.username,
      password: parsed.data.password,
      nickname: parsed.data.nickname,
      tenantId: parsed.data.tenant_id,
    });
    return { code: 0, message: 'ok', data };
  });

  app.post('/api/v2/iam/auth/login', async (request) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.message, ErrorCode.BAD_REQUEST, 400);
    }
    const data = await iamService.login({
      username: parsed.data.username,
      password: parsed.data.password,
      tenantId: parsed.data.tenant_id,
      ip: request.ip,
      device: parsed.data.device ?? String(request.headers['user-agent'] ?? '').slice(0, 100),
    });
    return { code: 0, message: 'ok', data };
  });

  app.post('/api/v2/iam/auth/refresh', async (request) => {
    const parsed = refreshSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.message, ErrorCode.BAD_REQUEST, 400);
    }
    const data = await iamService.refreshToken(parsed.data.refresh_token);
    return { code: 0, message: 'ok', data };
  });

  app.post('/api/v2/iam/auth/logout', async (request) => {
    const token = extractBearerToken(request);
    iamService.logout(token);
    return { code: 0, message: 'ok', data: { logged_out: true } };
  });

  if (internalSecret) {
    app.post('/internal/iam/exchange-legacy-user', async (request) => {
      verifyInternalServiceSecret(request, internalSecret);
      const parsed = z
        .object({
          uid: z.coerce.number().int().positive(),
          account: z.string().min(1).max(100),
          nickname: z.string().max(100).optional(),
          avatar: z.string().max(500).optional(),
          tenant_id: z.coerce.number().int().positive().optional(),
        })
        .safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(parsed.error.message, ErrorCode.BAD_REQUEST, 400);
      }
      const data = await iamService.exchangeLegacyUser({
        uid: parsed.data.uid,
        account: parsed.data.account,
        nickname: parsed.data.nickname,
        avatar: parsed.data.avatar,
        tenantId: parsed.data.tenant_id,
      });
      return { code: 0, message: 'ok', data };
    });
  }

  app.get('/api/v2/iam/me', async (request) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const tenants = await iamService.listUserTenants(ctx.userId);
    return { code: 0, message: 'ok', data: { ...ctx, tenants } };
  });

  app.post('/api/v2/iam/tenants/switch', async (request) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = switchTenantSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.message, ErrorCode.BAD_REQUEST, 400);
    }
    const data = await iamService.switchTenant(ctx.userId, parsed.data.tenant_id);
    return { code: 0, message: 'ok', data };
  });

  app.post('/api/v2/iam/tenants', async (request) => {
    const ctx = await authenticateIamRequest(request, iamService, 'iam:tenant:manage');
    const parsed = createTenantSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.message, ErrorCode.BAD_REQUEST, 400);
    }
    const data = await iamService.createTenant(ctx, {
      name: parsed.data.name,
      code: parsed.data.code,
      tenantType: parsed.data.tenant_type,
    });
    return { code: 0, message: 'ok', data };
  });

  app.get('/api/v2/iam/orgs', async (request) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const data = await iamService.listOrganizations(ctx);
    return { code: 0, message: 'ok', data };
  });

  app.post('/api/v2/iam/orgs', async (request) => {
    const ctx = await authenticateIamRequest(request, iamService, 'iam:org:manage');
    const parsed = createOrgSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.message, ErrorCode.BAD_REQUEST, 400);
    }
    const data = await iamService.createOrganization(ctx, {
      parentId: parsed.data.parent_id,
      name: parsed.data.name,
      orgType: parsed.data.org_type,
    });
    return { code: 0, message: 'ok', data };
  });

  app.get('/api/v2/iam/roles', async (request) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const data = await iamService.listRoles(ctx);
    return { code: 0, message: 'ok', data };
  });

  app.post('/api/v2/iam/roles/assign', async (request) => {
    const ctx = await authenticateIamRequest(request, iamService, 'iam:user:manage');
    const parsed = assignRoleSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.message, ErrorCode.BAD_REQUEST, 400);
    }
    await iamService.assignRoleToUser(ctx, {
      targetUserId: parsed.data.user_id,
      roleCode: parsed.data.role_code,
      orgId: parsed.data.org_id,
    });
    return { code: 0, message: 'ok', data: { assigned: true } };
  });

  app.get('/api/v2/iam/audit/logs', async (request) => {
    const ctx = await authenticateIamRequest(request, iamService, 'iam:audit:read');
    const data = await iamService.listAuditLogs(ctx, 50);
    return { code: 0, message: 'ok', data };
  });
}
