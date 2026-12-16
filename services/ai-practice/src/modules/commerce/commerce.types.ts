export type CommerceProductType = 'course' | 'plan' | 'practice_pack';
export type CommerceOrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'REFUNDING' | 'REFUNDED';
export type CommercePaymentChannel = 'wechat' | 'alipay' | 'bank' | 'mock';
export type CommercePaymentStatus = 'INIT' | 'SUCCEEDED' | 'FAILED';
export type CommerceRefundStatus = 'REQUESTED' | 'APPROVED' | 'REFUNDED' | 'REJECTED';
export type CommerceEntitlementType = 'course_access' | 'practice_credits' | 'plan';
export type CommerceEntitlementStatus = 'ACTIVE' | 'FROZEN' | 'EXPIRED';
export type CommerceLedgerSourceType = 'ORDER_PAID' | 'USAGE' | 'REFUND' | 'MANUAL';
export type CommerceReconciliationResult = 'MATCHED' | 'MISMATCHED';

export interface CommerceProduct {
  id: number;
  tenantId: number;
  productType: CommerceProductType;
  name: string;
  resourceId: number;
  status: number;
}

export interface CommerceSku {
  id: number;
  productId: number;
  skuCode: string;
  /** 价格（最小货币单位：分，整数） */
  priceAmount: number;
  currency: string;
  entitlementQuota: number;
  validDays: number;
}

export interface CommerceOrderItem {
  id: number;
  orderId: number;
  productId: number;
  skuId: number;
  quantity: number;
  /** 单价（分） */
  unitPrice: number;
}

export interface CommerceOrder {
  id: number;
  tenantId: number;
  userId: number;
  orderNo: string;
  /** 订单总额（分） */
  totalAmount: number;
  currency: string;
  status: CommerceOrderStatus;
  createdAt: string;
  items?: CommerceOrderItem[];
}

export interface CommercePayment {
  id: number;
  orderId: number;
  channel: CommercePaymentChannel;
  channelTradeNo: string;
  amount: number;
  status: CommercePaymentStatus;
}

export interface CommerceRefund {
  id: number;
  orderId: number;
  paymentId: number;
  refundNo: string;
  amount: number;
  status: CommerceRefundStatus;
  reason: string;
}

export interface CommerceEntitlement {
  id: number;
  tenantId: number;
  userId: number;
  entitlementType: CommerceEntitlementType;
  resourceId: number;
  quota: number;
  status: CommerceEntitlementStatus;
  expiresAt: string | null;
}

export interface CommerceReconciliation {
  id: number;
  channel: CommercePaymentChannel;
  billDate: string;
  localAmount: number;
  channelAmount: number;
  differenceAmount: number;
  result: CommerceReconciliationResult;
}

export interface CreateProductWithSkuInput {
  tenantId: number;
  productType: CommerceProductType;
  name: string;
  resourceId?: number;
  skuCode: string;
  priceAmount: number;
  currency?: string;
  entitlementQuota?: number;
  validDays?: number;
}

export interface CreateOrderInput {
  tenantId: number;
  userId: number;
  items: Array<{
    skuCode: string;
    quantity: number;
  }>;
}

export interface PaymentCallbackInput {
  channel: CommercePaymentChannel;
  eventId: string;
  orderNo: string;
  channelTradeNo: string;
  amount: number;
  signature: string;
}

export interface PaymentCallbackResult {
  idempotentReplay: boolean;
  order: CommerceOrder;
  payment: CommercePayment;
  entitlementsGranted: CommerceEntitlement[];
}

export interface RequestRefundInput {
  tenantId: number;
  userId: number;
  orderNo: string;
  reason: string;
}

export interface ReconcileInput {
  channel: CommercePaymentChannel;
  billDate: string;
  channelAmount: number;
}
