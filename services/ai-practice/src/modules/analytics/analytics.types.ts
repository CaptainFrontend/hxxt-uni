export interface TenantAnalyticsOverview {
  tenantId: number;
  lmsCourses: number;
  lmsCertificates: number;
  commercePaidOrders: number;
  commercePaidAmountCents: number;
  modelRequests: number;
  modelBlockedRequests: number;
  agentTasks: number;
  mediaRooms: number;
  avatarTasks: number;
  generatedAt: string;
}

export interface AuditEventInput {
  tenantId: number;
  userId: number;
  eventType: string;
  resourceType: string;
  resourceId: string;
  payload?: Record<string, unknown>;
}
