import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamRepository } from './iam.repository.js';
import type { IamAuthContext, IamOrganization, IamRole, IamTenant, IamUser } from './iam.types.js';
import type { IamJwtService } from './jwt.service.js';
import { hashPassword, needsRehash, verifyPassword } from './password.js';

const DEFAULT_TENANT_ID = 1;

export interface AuthTokenResult {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: IamUser;
  tenant_id: number;
  roles: string[];
  permissions: string[];
}

export class IamService {
  constructor(
    private readonly repo: IamRepository,
    private readonly jwtService: IamJwtService,
  ) {}

  public async register(input: {
    username: string;
    password: string;
    nickname?: string;
    tenantId?: number;
  }): Promise<AuthTokenResult> {
    const username = input.username.trim();
    if (!username || input.password.length < 6) {
      throw new AppError('用户名不能为空且密码长度不能少于 6 位', ErrorCode.BAD_REQUEST, 400);
    }

    const existing = await this.repo.findUserByUsername(username);
    if (existing) {
      throw new AppError('该账号已存在', ErrorCode.CONFLICT, 409);
    }

    const user = await this.repo.createUser({
      username,
      nickname: input.nickname?.trim() || username,
    });
    await this.repo.upsertPasswordHash(user.id, hashPassword(input.password));

    const tenantId = input.tenantId ?? DEFAULT_TENANT_ID;
    await this.repo.upsertMembership(tenantId, user.id, 0);

    const learnerRole = await this.repo.findRoleByCode('learner', tenantId);
    if (learnerRole) {
      await this.repo.assignRole(user.id, learnerRole.id, tenantId, 0);
    }

    return this.buildAuthResult(user, tenantId);
  }

  /**
   * 内部接口：为已通过 ThinkPHP 鉴权的存量用户（eb_user）无感签发 V2 IAM Token
   */
  public async exchangeLegacyUser(input: {
    uid: number;
    account: string;
    nickname?: string;
    avatar?: string;
    tenantId?: number;
  }): Promise<AuthTokenResult> {
    const tenantId = input.tenantId ?? DEFAULT_TENANT_ID;
    const account = input.account.trim() || `eb_${input.uid}`;
    let user = await this.repo.findUserByUsername(account);
    if (!user) {
      user = await this.repo.createUser({
        username: account,
        nickname: input.nickname?.trim() || account,
        avatar: input.avatar ?? '',
      });
      await this.repo.linkExternalIdentity(user.id, 'legacy_eb', String(input.uid));
      await this.repo.upsertMembership(tenantId, user.id, 0);
      const learnerRole = await this.repo.findRoleByCode('learner', tenantId);
      if (learnerRole) {
        await this.repo.assignRole(user.id, learnerRole.id, tenantId, 0);
      }
    }
    return this.buildAuthResult(user, tenantId);
  }

  /**
   * 统一登录：优先校验 iam_users，若不存在则自动兼容 V1.0 eb_user（MD5 校验通过后无感迁移并升级为 scrypt）
   */
  public async login(input: {
    username: string;
    password: string;
    tenantId?: number;
    ip?: string;
    device?: string;
  }): Promise<AuthTokenResult> {
    const username = input.username.trim();
    const ip = input.ip ?? '';
    const device = input.device ?? 'unknown';

    let user = await this.repo.findUserByUsername(username);
    let migratedFromLegacy = false;

    if (!user) {
      const legacy = await this.repo.findLegacyEbUser(username);
      if (!legacy || !verifyPassword(input.password, legacy.pwd)) {
        await this.repo.recordLoginLog({
          userId: 0,
          username,
          tenantId: input.tenantId ?? DEFAULT_TENANT_ID,
          ip,
          device,
          result: 'FAILED',
          reason: 'Invalid username or password',
        });
        throw new AppError('账号或密码错误', ErrorCode.UNAUTHORIZED, 401);
      }

      // V1.0 老用户无感迁移至 V2.0 IAM
      user = await this.repo.createUser({
        username: legacy.account,
        nickname: legacy.nickname || legacy.account,
        avatar: legacy.avatar,
      });
      await this.repo.upsertPasswordHash(user.id, hashPassword(input.password));
      await this.repo.linkExternalIdentity(user.id, 'legacy_eb', String(legacy.uid));
      await this.repo.upsertMembership(DEFAULT_TENANT_ID, user.id, 0);

      const learnerRole = await this.repo.findRoleByCode('learner', DEFAULT_TENANT_ID);
      if (learnerRole) {
        await this.repo.assignRole(user.id, learnerRole.id, DEFAULT_TENANT_ID, 0);
      }
      migratedFromLegacy = true;
    } else {
      if (user.status !== 1) {
        await this.repo.recordLoginLog({
          userId: user.id,
          username,
          tenantId: input.tenantId ?? DEFAULT_TENANT_ID,
          ip,
          device,
          result: 'FAILED',
          reason: 'User disabled',
        });
        throw new AppError('账号已被禁用', ErrorCode.FORBIDDEN, 403);
      }

      const storedHash = await this.repo.getPasswordHash(user.id);
      if (!storedHash || !verifyPassword(input.password, storedHash)) {
        await this.repo.recordLoginLog({
          userId: user.id,
          username,
          tenantId: input.tenantId ?? DEFAULT_TENANT_ID,
          ip,
          device,
          result: 'FAILED',
          reason: 'Invalid password',
        });
        throw new AppError('账号或密码错误', ErrorCode.UNAUTHORIZED, 401);
      }

      if (needsRehash(storedHash)) {
        await this.repo.upsertPasswordHash(user.id, hashPassword(input.password));
      }
    }

    const targetTenantId = input.tenantId ?? DEFAULT_TENANT_ID;
    const membership = await this.repo.findMembership(targetTenantId, user.id);
    if (!membership) {
      throw new AppError('当前用户不属于该租户空间', ErrorCode.FORBIDDEN, 403);
    }

    await this.repo.recordLoginLog({
      userId: user.id,
      username: user.username,
      tenantId: targetTenantId,
      ip,
      device,
      result: 'SUCCESS',
      reason: migratedFromLegacy ? 'Migrated from legacy eb_user' : '',
    });

    return this.buildAuthResult(user, targetTenantId);
  }

  public async refreshToken(refreshToken: string): Promise<AuthTokenResult> {
    const payload = this.jwtService.verify(refreshToken, 'refresh');
    const user = await this.repo.findUserById(payload.uid);
    if (!user || user.status !== 1) {
      throw new AppError('用户不存在或已禁用', ErrorCode.UNAUTHORIZED, 401);
    }
    const membership = await this.repo.findMembership(payload.tid, user.id);
    if (!membership) {
      throw new AppError('租户成员关系已失效', ErrorCode.FORBIDDEN, 403);
    }
    // Rotate refresh token
    this.jwtService.revoke(payload.jti, payload.exp);
    return this.buildAuthResult(user, payload.tid);
  }

  public logout(accessToken: string): void {
    const payload = this.jwtService.verify(accessToken, 'access');
    this.jwtService.revoke(payload.jti, payload.exp);
  }

  public async resolveAuthContext(
    accessToken: string,
    requestedTenantId?: number,
  ): Promise<IamAuthContext> {
    const payload = this.jwtService.verify(accessToken, 'access');
    const tenantId = requestedTenantId ?? payload.tid;

    const membership = await this.repo.findMembership(tenantId, payload.uid);
    if (!membership) {
      throw new AppError('无权访问目标租户资源', ErrorCode.FORBIDDEN, 403);
    }

    const [roles, permissions] = await Promise.all([
      this.repo.getUserRoleCodes(payload.uid, tenantId),
      this.repo.getUserPermissionCodes(payload.uid, tenantId),
    ]);

    return {
      userId: payload.uid,
      username: payload.username,
      tenantId,
      roles,
      permissions,
      jti: payload.jti,
    };
  }

  public async switchTenant(userId: number, targetTenantId: number): Promise<AuthTokenResult> {
    const user = await this.repo.findUserById(userId);
    if (!user || user.status !== 1) {
      throw new AppError('用户不存在或已禁用', ErrorCode.UNAUTHORIZED, 401);
    }
    const membership = await this.repo.findMembership(targetTenantId, userId);
    if (!membership) {
      throw new AppError('无权切换到未加入的租户', ErrorCode.FORBIDDEN, 403);
    }
    return this.buildAuthResult(user, targetTenantId);
  }

  public async listUserTenants(userId: number): Promise<IamTenant[]> {
    return this.repo.listTenantsForUser(userId);
  }

  public async createTenant(
    actor: IamAuthContext,
    input: { name: string; code: string; tenantType?: 'personal' | 'enterprise' },
  ): Promise<IamTenant> {
    const tenant = await this.repo.createTenant({
      name: input.name,
      code: input.code,
      tenantType: input.tenantType ?? 'enterprise',
    });
    await this.repo.upsertMembership(tenant.id, actor.userId, 0);
    const adminRole = await this.repo.findRoleByCode('tenant_admin', tenant.id);
    if (adminRole) {
      await this.repo.assignRole(actor.userId, adminRole.id, tenant.id, 0);
    }
    await this.repo.recordOperationLog({
      tenantId: tenant.id,
      userId: actor.userId,
      action: 'CREATE_TENANT',
      resource: `tenant:${tenant.id}`,
      detail: { name: tenant.name, code: tenant.code },
    });
    return tenant;
  }

  public async createOrganization(
    actor: IamAuthContext,
    input: { parentId?: number; name: string; orgType?: string },
  ): Promise<IamOrganization> {
    const org = await this.repo.createOrganization({
      tenantId: actor.tenantId,
      parentId: input.parentId ?? 0,
      name: input.name,
      orgType: input.orgType ?? 'department',
    });
    await this.repo.recordOperationLog({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'CREATE_ORG',
      resource: `org:${org.id}`,
      detail: { name: org.name, parentId: org.parentId },
    });
    return org;
  }

  public async listOrganizations(actor: IamAuthContext): Promise<IamOrganization[]> {
    return this.repo.listOrganizations(actor.tenantId);
  }

  public async listRoles(actor: IamAuthContext): Promise<IamRole[]> {
    return this.repo.listRoles(actor.tenantId);
  }

  public async assignRoleToUser(
    actor: IamAuthContext,
    input: { targetUserId: number; roleCode: string; orgId?: number },
  ): Promise<void> {
    const role = await this.repo.findRoleByCode(input.roleCode, actor.tenantId);
    if (!role) {
      throw new AppError(`角色不存在: ${input.roleCode}`, ErrorCode.NOT_FOUND, 404);
    }
    await this.repo.upsertMembership(actor.tenantId, input.targetUserId, input.orgId ?? 0);
    await this.repo.assignRole(input.targetUserId, role.id, actor.tenantId, input.orgId ?? 0);
    await this.repo.recordOperationLog({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'ASSIGN_ROLE',
      resource: `user:${input.targetUserId}`,
      detail: { roleCode: input.roleCode, orgId: input.orgId ?? 0 },
    });
  }

  public async listAuditLogs(
    actor: IamAuthContext,
    limit = 50,
  ): Promise<Array<Record<string, unknown>>> {
    return this.repo.listOperationLogs(actor.tenantId, limit);
  }

  private async buildAuthResult(user: IamUser, tenantId: number): Promise<AuthTokenResult> {
    const [roles, permissions] = await Promise.all([
      this.repo.getUserRoleCodes(user.id, tenantId),
      this.repo.getUserPermissionCodes(user.id, tenantId),
    ]);
    const pair = this.jwtService.issueTokenPair({
      userId: user.id,
      username: user.username,
      tenantId,
      roles,
    });
    return {
      access_token: pair.accessToken,
      refresh_token: pair.refreshToken,
      expires_in: pair.expiresIn,
      user,
      tenant_id: tenantId,
      roles,
      permissions,
    };
  }
}
