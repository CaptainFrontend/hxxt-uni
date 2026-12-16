import type mysql from 'mysql2/promise';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { IamRepository } from './iam.repository.js';
import type {
  IamLoginLogInput,
  IamMembership,
  IamOperationLogInput,
  IamOrganization,
  IamRole,
  IamTenant,
  IamUser,
  LegacyEbUser,
} from './iam.types.js';

export class MysqlIamRepository implements IamRepository {
  constructor(private readonly pool: mysql.Pool) {}

  public async findUserByUsername(username: string): Promise<IamUser | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, username, nickname, avatar, status FROM iam_users WHERE username = ? AND deleted_at IS NULL LIMIT 1`,
      [username],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: Number(r.id),
      username: String(r.username),
      nickname: String(r.nickname ?? ''),
      avatar: String(r.avatar ?? ''),
      status: Number(r.status),
    };
  }

  public async findUserById(userId: number): Promise<IamUser | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, username, nickname, avatar, status FROM iam_users WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      [userId],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: Number(r.id),
      username: String(r.username),
      nickname: String(r.nickname ?? ''),
      avatar: String(r.avatar ?? ''),
      status: Number(r.status),
    };
  }

  public async createUser(input: {
    username: string;
    nickname: string;
    avatar?: string;
  }): Promise<IamUser> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO iam_users (username, nickname, avatar, status, created_at, updated_at)
       VALUES (?, ?, ?, 1, NOW(), NOW())`,
      [input.username, input.nickname, input.avatar ?? ''],
    );
    return {
      id: Number(res.insertId),
      username: input.username,
      nickname: input.nickname,
      avatar: input.avatar ?? '',
      status: 1,
    };
  }

  public async getPasswordHash(userId: number): Promise<string | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT credential_hash FROM iam_user_credentials WHERE user_id = ? AND credential_type = 'password' LIMIT 1`,
      [userId],
    );
    return rows[0]?.credential_hash ? String(rows[0].credential_hash) : null;
  }

  public async upsertPasswordHash(userId: number, hash: string): Promise<void> {
    await this.pool.query(
      `INSERT INTO iam_user_credentials (user_id, credential_type, credential_hash, created_at, updated_at)
       VALUES (?, 'password', ?, NOW(), NOW())
       ON DUPLICATE KEY UPDATE credential_hash = VALUES(credential_hash), updated_at = NOW()`,
      [userId, hash],
    );
  }

  public async linkExternalIdentity(
    userId: number,
    provider: string,
    providerUid: string,
  ): Promise<void> {
    await this.pool.query(
      `INSERT IGNORE INTO iam_user_identities (user_id, provider, provider_uid, created_at)
       VALUES (?, ?, ?, NOW())`,
      [userId, provider, providerUid],
    );
  }

  public async findLegacyEbUser(account: string): Promise<LegacyEbUser | null> {
    try {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT uid, account, pwd, nickname, avatar FROM eb_user WHERE account = ? AND is_del = 0 LIMIT 1`,
        [account],
      );
      const r = rows[0];
      if (!r) return null;
      return {
        uid: Number(r.uid),
        account: String(r.account),
        pwd: String(r.pwd ?? ''),
        nickname: String(r.nickname ?? ''),
        avatar: String(r.avatar ?? ''),
      };
    } catch {
      // eb_user 不存在时安全降级为 null，不阻断纯 V2.0 环境
      return null;
    }
  }

  public async createTenant(input: {
    name: string;
    code: string;
    tenantType: 'personal' | 'enterprise';
  }): Promise<IamTenant> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO iam_tenants (name, code, tenant_type, status, created_at, updated_at)
       VALUES (?, ?, ?, 1, NOW(), NOW())`,
      [input.name, input.code, input.tenantType],
    );
    return {
      id: Number(res.insertId),
      name: input.name,
      code: input.code,
      tenantType: input.tenantType,
      status: 1,
    };
  }

  public async listTenantsForUser(userId: number): Promise<IamTenant[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT t.id, t.name, t.code, t.tenant_type, t.status
       FROM iam_tenants t
       INNER JOIN iam_memberships m ON m.tenant_id = t.id
       WHERE m.user_id = ? AND m.status = 1 AND t.status = 1 AND t.deleted_at IS NULL
       ORDER BY t.id ASC`,
      [userId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      code: String(r.code),
      tenantType: r.tenant_type === 'personal' ? 'personal' : 'enterprise',
      status: Number(r.status),
    }));
  }

  public async findMembership(tenantId: number, userId: number): Promise<IamMembership | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, tenant_id, user_id, org_id, status
       FROM iam_memberships
       WHERE tenant_id = ? AND user_id = ? AND status = 1
       LIMIT 1`,
      [tenantId, userId],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      userId: Number(r.user_id),
      orgId: Number(r.org_id),
      status: Number(r.status),
    };
  }

  public async upsertMembership(tenantId: number, userId: number, orgId = 0): Promise<void> {
    await this.pool.query(
      `INSERT INTO iam_memberships (tenant_id, user_id, org_id, status, created_at, updated_at)
       VALUES (?, ?, ?, 1, NOW(), NOW())
       ON DUPLICATE KEY UPDATE org_id = VALUES(org_id), status = 1, updated_at = NOW()`,
      [tenantId, userId, orgId],
    );
  }

  public async createOrganization(input: {
    tenantId: number;
    parentId: number;
    name: string;
    orgType: string;
  }): Promise<IamOrganization> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO iam_organizations (tenant_id, parent_id, name, org_type, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, NOW(), NOW())`,
      [input.tenantId, input.parentId, input.name, input.orgType],
    );
    return {
      id: Number(res.insertId),
      tenantId: input.tenantId,
      parentId: input.parentId,
      name: input.name,
      orgType: input.orgType,
      status: 1,
    };
  }

  public async listOrganizations(tenantId: number): Promise<IamOrganization[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, tenant_id, parent_id, name, org_type, status
       FROM iam_organizations
       WHERE tenant_id = ? AND deleted_at IS NULL
       ORDER BY parent_id ASC, id ASC`,
      [tenantId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      parentId: Number(r.parent_id),
      name: String(r.name),
      orgType: String(r.org_type),
      status: Number(r.status),
    }));
  }

  public async listRoles(tenantId: number): Promise<IamRole[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, tenant_id, code, name, scope
       FROM iam_roles
       WHERE tenant_id = 0 OR tenant_id = ?
       ORDER BY id ASC`,
      [tenantId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      code: String(r.code),
      name: String(r.name),
      scope: String(r.scope),
    }));
  }

  public async findRoleByCode(code: string, tenantId = 0): Promise<IamRole | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, tenant_id, code, name, scope
       FROM iam_roles
       WHERE code = ? AND (tenant_id = ? OR tenant_id = 0)
       ORDER BY tenant_id DESC
       LIMIT 1`,
      [code, tenantId],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      code: String(r.code),
      name: String(r.name),
      scope: String(r.scope),
    };
  }

  public async assignRole(
    userId: number,
    roleId: number,
    tenantId: number,
    orgId = 0,
  ): Promise<void> {
    await this.pool.query(
      `INSERT IGNORE INTO iam_user_roles (user_id, role_id, tenant_id, org_id, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [userId, roleId, tenantId, orgId],
    );
  }

  public async getUserRoleCodes(userId: number, tenantId: number): Promise<string[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT DISTINCT r.code
       FROM iam_roles r
       INNER JOIN iam_user_roles ur ON ur.role_id = r.id
       WHERE ur.user_id = ? AND ur.tenant_id = ?`,
      [userId, tenantId],
    );
    return rows.map((r) => String(r.code));
  }

  public async getUserPermissionCodes(userId: number, tenantId: number): Promise<string[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT DISTINCT p.code
       FROM iam_permissions p
       INNER JOIN iam_role_permissions rp ON rp.permission_id = p.id
       INNER JOIN iam_user_roles ur ON ur.role_id = rp.role_id
       WHERE ur.user_id = ? AND ur.tenant_id = ?`,
      [userId, tenantId],
    );
    return rows.map((r) => String(r.code));
  }

  public async recordLoginLog(input: IamLoginLogInput): Promise<void> {
    await this.pool.query(
      `INSERT INTO iam_login_logs (user_id, username, tenant_id, ip, device, result, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        input.userId,
        input.username,
        input.tenantId,
        input.ip,
        input.device,
        input.result,
        input.reason ?? '',
      ],
    );
  }

  public async recordOperationLog(input: IamOperationLogInput): Promise<void> {
    await this.pool.query(
      `INSERT INTO iam_operation_logs (tenant_id, user_id, action, resource, detail, trace_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NOW())`,
      [
        input.tenantId,
        input.userId,
        input.action,
        input.resource,
        JSON.stringify(input.detail ?? {}),
        input.traceId ?? '',
      ],
    );
  }

  public async listOperationLogs(
    tenantId: number,
    limit = 50,
  ): Promise<Array<Record<string, unknown>>> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id, tenant_id, user_id, action, resource, detail, trace_id, created_at
       FROM iam_operation_logs
       WHERE tenant_id = ?
       ORDER BY id DESC
       LIMIT ?`,
      [tenantId, Math.min(Math.max(limit, 1), 200)],
    );
    return rows as Array<Record<string, unknown>>;
  }
}
