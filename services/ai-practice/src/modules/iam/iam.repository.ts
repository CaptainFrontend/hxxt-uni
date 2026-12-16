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

export interface IamRepository {
  findUserByUsername(username: string): Promise<IamUser | null>;
  findUserById(userId: number): Promise<IamUser | null>;
  createUser(input: { username: string; nickname: string; avatar?: string }): Promise<IamUser>;
  getPasswordHash(userId: number): Promise<string | null>;
  upsertPasswordHash(userId: number, hash: string): Promise<void>;
  linkExternalIdentity(userId: number, provider: string, providerUid: string): Promise<void>;
  findLegacyEbUser(account: string): Promise<LegacyEbUser | null>;

  createTenant(input: {
    name: string;
    code: string;
    tenantType: 'personal' | 'enterprise';
  }): Promise<IamTenant>;
  listTenantsForUser(userId: number): Promise<IamTenant[]>;
  findMembership(tenantId: number, userId: number): Promise<IamMembership | null>;
  upsertMembership(tenantId: number, userId: number, orgId?: number): Promise<void>;

  createOrganization(input: {
    tenantId: number;
    parentId: number;
    name: string;
    orgType: string;
  }): Promise<IamOrganization>;
  listOrganizations(tenantId: number): Promise<IamOrganization[]>;

  listRoles(tenantId: number): Promise<IamRole[]>;
  findRoleByCode(code: string, tenantId?: number): Promise<IamRole | null>;
  assignRole(userId: number, roleId: number, tenantId: number, orgId?: number): Promise<void>;
  getUserRoleCodes(userId: number, tenantId: number): Promise<string[]>;
  getUserPermissionCodes(userId: number, tenantId: number): Promise<string[]>;

  recordLoginLog(input: IamLoginLogInput): Promise<void>;
  recordOperationLog(input: IamOperationLogInput): Promise<void>;
  listOperationLogs(tenantId: number, limit?: number): Promise<Array<Record<string, unknown>>>;
}
