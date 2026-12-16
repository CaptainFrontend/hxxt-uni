import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/infrastructure/config/env.js';
import type { IamRepository } from '../src/modules/iam/iam.repository.js';
import { IamService } from '../src/modules/iam/iam.service.js';
import type {
  IamLoginLogInput,
  IamMembership,
  IamOperationLogInput,
  IamOrganization,
  IamRole,
  IamTenant,
  IamUser,
  LegacyEbUser,
} from '../src/modules/iam/iam.types.js';
import { IamJwtService } from '../src/modules/iam/jwt.service.js';

class InMemoryIamRepository implements IamRepository {
  public users: IamUser[] = [];
  public passwords = new Map<number, string>();
  public identities: Array<{ userId: number; provider: string; providerUid: string }> = [];
  public legacyUsers: LegacyEbUser[] = [
    {
      uid: 89845,
      account: '17620404262',
      pwd: createHash('md5').update('123456').digest('hex'),
      nickname: '老学员',
      avatar: '',
    },
  ];
  public tenants: IamTenant[] = [
    { id: 1, name: '默认空间', code: 'default', tenantType: 'personal', status: 1 },
    { id: 2, name: '企业租户A', code: 'corp-a', tenantType: 'enterprise', status: 1 },
  ];
  public memberships: IamMembership[] = [];
  public orgs: IamOrganization[] = [];
  public roles: IamRole[] = [
    { id: 1, tenantId: 0, code: 'platform_super_admin', name: '平台超管', scope: 'platform' },
    { id: 2, tenantId: 0, code: 'tenant_admin', name: '企业管理员', scope: 'tenant' },
    { id: 5, tenantId: 0, code: 'learner', name: '学员', scope: 'org' },
  ];
  public rolePerms = new Map<number, string[]>([
    [1, ['iam:tenant:manage', 'iam:org:manage', 'iam:user:manage', 'iam:audit:read']],
    [2, ['iam:org:manage', 'iam:user:manage', 'iam:audit:read']],
    [5, ['practice:session:use']],
  ]);
  public userRoles: Array<{ userId: number; roleId: number; tenantId: number; orgId: number }> = [];
  public loginLogs: IamLoginLogInput[] = [];
  public opLogs: IamOperationLogInput[] = [];
  private nextId = 10;

  async findUserByUsername(username: string) {
    return this.users.find((u) => u.username === username) ?? null;
  }
  async findUserById(userId: number) {
    return this.users.find((u) => u.id === userId) ?? null;
  }
  async createUser(input: { username: string; nickname: string; avatar?: string }) {
    const u: IamUser = {
      id: this.nextId++,
      username: input.username,
      nickname: input.nickname,
      avatar: input.avatar ?? '',
      status: 1,
    };
    this.users.push(u);
    return u;
  }
  async getPasswordHash(userId: number) {
    return this.passwords.get(userId) ?? null;
  }
  async upsertPasswordHash(userId: number, hash: string) {
    this.passwords.set(userId, hash);
  }
  async linkExternalIdentity(userId: number, provider: string, providerUid: string) {
    this.identities.push({ userId, provider, providerUid });
  }
  async findLegacyEbUser(account: string) {
    return this.legacyUsers.find((u) => u.account === account) ?? null;
  }
  async createTenant(input: { name: string; code: string; tenantType: 'personal' | 'enterprise' }) {
    const t: IamTenant = { id: this.nextId++, ...input, status: 1 };
    this.tenants.push(t);
    return t;
  }
  async listTenantsForUser(userId: number) {
    const tids = new Set(
      this.memberships.filter((m) => m.userId === userId).map((m) => m.tenantId),
    );
    return this.tenants.filter((t) => tids.has(t.id));
  }
  async findMembership(tenantId: number, userId: number) {
    return this.memberships.find((m) => m.tenantId === tenantId && m.userId === userId) ?? null;
  }
  async upsertMembership(tenantId: number, userId: number, orgId = 0) {
    const existing = await this.findMembership(tenantId, userId);
    if (!existing) {
      this.memberships.push({ id: this.nextId++, tenantId, userId, orgId, status: 1 });
    }
  }
  async createOrganization(input: {
    tenantId: number;
    parentId: number;
    name: string;
    orgType: string;
  }) {
    const o: IamOrganization = { id: this.nextId++, ...input, status: 1 };
    this.orgs.push(o);
    return o;
  }
  async listOrganizations(tenantId: number) {
    return this.orgs.filter((o) => o.tenantId === tenantId);
  }
  async listRoles(tenantId: number) {
    return this.roles.filter((r) => r.tenantId === 0 || r.tenantId === tenantId);
  }
  async findRoleByCode(code: string) {
    return this.roles.find((r) => r.code === code) ?? null;
  }
  async assignRole(userId: number, roleId: number, tenantId: number, orgId = 0) {
    this.userRoles.push({ userId, roleId, tenantId, orgId });
  }
  async getUserRoleCodes(userId: number, tenantId: number) {
    const rids = this.userRoles
      .filter((ur) => ur.userId === userId && ur.tenantId === tenantId)
      .map((ur) => ur.roleId);
    return this.roles.filter((r) => rids.includes(r.id)).map((r) => r.code);
  }
  async getUserPermissionCodes(userId: number, tenantId: number) {
    const rids = this.userRoles
      .filter((ur) => ur.userId === userId && ur.tenantId === tenantId)
      .map((ur) => ur.roleId);
    const perms = new Set<string>();
    for (const rid of rids) {
      for (const p of this.rolePerms.get(rid) ?? []) perms.add(p);
    }
    return Array.from(perms);
  }
  async recordLoginLog(input: IamLoginLogInput) {
    this.loginLogs.push(input);
  }
  async recordOperationLog(input: IamOperationLogInput) {
    this.opLogs.push(input);
  }
  async listOperationLogs(tenantId: number) {
    return this.opLogs
      .filter((l) => l.tenantId === tenantId)
      .map((l) => ({ ...l }) as Record<string, unknown>);
  }
}

describe('V2.0 Phase 1 IAM Service & RBAC (TASK-210 ~ TASK-217)', () => {
  it('migrates legacy eb_user on login, upgrades password to scrypt, and logs audit', async () => {
    const repo = new InMemoryIamRepository();
    const jwt = new IamJwtService('test-iam-secret');
    const iam = new IamService(repo, jwt);
    const app = buildApp(loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }), {
      iamService: iam,
    });

    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/v2/iam/auth/login',
      payload: { username: '17620404262', password: '123456' },
    });

    expect(loginRes.statusCode).toBe(200);
    const body = loginRes.json();
    expect(body.data.roles).toContain('learner');
    expect(repo.identities).toContainEqual({
      userId: body.data.user.id,
      provider: 'legacy_eb',
      providerUid: '89845',
    });
    expect(repo.passwords.get(body.data.user.id)?.startsWith('scrypt$')).toBe(true);
    expect(repo.loginLogs.at(-1)?.result).toBe('SUCCESS');

    await app.close();
  });

  it('enforces multi-tenant isolation, RBAC permission checks, refresh rotation, and logout revocation', async () => {
    const repo = new InMemoryIamRepository();
    const jwt = new IamJwtService('test-iam-secret');
    const iam = new IamService(repo, jwt);
    const app = buildApp(loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }), {
      iamService: iam,
    });

    // Register normal learner in default tenant 1
    const regRes = await app.inject({
      method: 'POST',
      url: '/api/v2/iam/auth/register',
      payload: { username: 'alice', password: 'password123', nickname: 'Alice' },
    });
    expect(regRes.statusCode).toBe(200);
    const { access_token: token, refresh_token: refresh, user } = regRes.json().data;

    // 1. Cross-tenant access to tenant 2 must be blocked with 403
    const crossTenant = await app.inject({
      method: 'GET',
      url: '/api/v2/iam/me',
      headers: { Authorization: `Bearer ${token}`, 'X-Tenant-Id': '2' },
    });
    expect(crossTenant.statusCode).toBe(403);

    // 2. Learner trying to create org without iam:org:manage must be blocked with 403
    const forbiddenOrg = await app.inject({
      method: 'POST',
      url: '/api/v2/iam/orgs',
      headers: { Authorization: `Bearer ${token}` },
      payload: { name: '教学部' },
    });
    expect(forbiddenOrg.statusCode).toBe(403);

    // 3. Grant tenant_admin in tenant 2 -> switch tenant -> create org succeeds & logs audit
    await repo.upsertMembership(2, user.id, 0);
    await repo.assignRole(user.id, 2, 2, 0);
    const switchRes = await app.inject({
      method: 'POST',
      url: '/api/v2/iam/tenants/switch',
      headers: { Authorization: `Bearer ${token}` },
      payload: { tenant_id: 2 },
    });
    expect(switchRes.statusCode).toBe(200);
    const corpToken = switchRes.json().data.access_token;

    const createOrgRes = await app.inject({
      method: 'POST',
      url: '/api/v2/iam/orgs',
      headers: { Authorization: `Bearer ${corpToken}` },
      payload: { name: '华东培训中心' },
    });
    expect(createOrgRes.statusCode).toBe(200);
    expect(repo.opLogs.some((l) => l.action === 'CREATE_ORG' && l.tenantId === 2)).toBe(true);

    // 4. Refresh token rotates and invalidates old refresh token
    const refreshRes = await app.inject({
      method: 'POST',
      url: '/api/v2/iam/auth/refresh',
      payload: { refresh_token: refresh },
    });
    expect(refreshRes.statusCode).toBe(200);
    const reuseRefresh = await app.inject({
      method: 'POST',
      url: '/api/v2/iam/auth/refresh',
      payload: { refresh_token: refresh },
    });
    expect(reuseRefresh.statusCode).toBe(401);

    // 5. Logout revokes access token
    const logoutRes = await app.inject({
      method: 'POST',
      url: '/api/v2/iam/auth/logout',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(logoutRes.statusCode).toBe(200);
    const afterLogout = await app.inject({
      method: 'GET',
      url: '/api/v2/iam/me',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(afterLogout.statusCode).toBe(401);

    await app.close();
  });
});
