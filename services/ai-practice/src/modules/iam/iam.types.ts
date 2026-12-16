export interface IamTenant {
  id: number;
  name: string;
  code: string;
  tenantType: 'personal' | 'enterprise';
  status: number;
}

export interface IamUser {
  id: number;
  username: string;
  nickname: string;
  avatar: string;
  status: number;
}

export interface IamOrganization {
  id: number;
  tenantId: number;
  parentId: number;
  name: string;
  orgType: string;
  status: number;
}

export interface IamRole {
  id: number;
  tenantId: number;
  code: string;
  name: string;
  scope: string;
}

export interface IamMembership {
  id: number;
  tenantId: number;
  userId: number;
  orgId: number;
  status: number;
}

export interface LegacyEbUser {
  uid: number;
  account: string;
  pwd: string;
  nickname: string;
  avatar: string;
}

export interface IamAuthContext {
  userId: number;
  username: string;
  tenantId: number;
  roles: string[];
  permissions: string[];
  jti: string;
}

export interface IamLoginLogInput {
  userId: number;
  username: string;
  tenantId: number;
  ip: string;
  device: string;
  result: 'SUCCESS' | 'FAILED';
  reason?: string;
}

export interface IamOperationLogInput {
  tenantId: number;
  userId: number;
  action: string;
  resource: string;
  detail?: Record<string, unknown>;
  traceId?: string;
}
