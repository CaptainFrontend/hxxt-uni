import type {
  CommerceEntitlement,
  CommerceEntitlementType,
  CommerceLedgerSourceType,
  CommerceOrder,
  CommerceOrderItem,
  CommerceOrderStatus,
  CommercePayment,
  CommercePaymentChannel,
  CommercePaymentStatus,
  CommerceProduct,
  CommerceReconciliation,
  CommerceReconciliationResult,
  CommerceRefund,
  CommerceRefundStatus,
  CommerceSku,
  CreateProductWithSkuInput,
} from './commerce.types.js';

export interface SkuWithProduct {
  sku: CommerceSku;
  product: CommerceProduct;
}

export interface CommerceRepository {
  createProductWithSku(
    input: CreateProductWithSkuInput,
  ): Promise<{ product: CommerceProduct; sku: CommerceSku }>;
  listProducts(tenantId: number): Promise<Array<{ product: CommerceProduct; skus: CommerceSku[] }>>;
  findSkuByCode(tenantId: number, skuCode: string): Promise<SkuWithProduct | null>;
  findSkuById(skuId: number): Promise<SkuWithProduct | null>;

  createOrder(input: {
    tenantId: number;
    userId: number;
    orderNo: string;
    totalAmount: number;
    currency: string;
    items: Array<{
      productId: number;
      skuId: number;
      quantity: number;
      unitPrice: number;
    }>;
  }): Promise<CommerceOrder>;
  findOrderByNo(orderNo: string): Promise<CommerceOrder | null>;
  listOrderItems(orderId: number): Promise<CommerceOrderItem[]>;
  updateOrderStatus(orderId: number, status: CommerceOrderStatus): Promise<void>;

  recordCallbackEvent(
    channel: CommercePaymentChannel,
    eventId: string,
    payloadHash: string,
  ): Promise<boolean>;
  createPayment(input: {
    orderId: number;
    channel: CommercePaymentChannel;
    channelTradeNo: string;
    amount: number;
    status: CommercePaymentStatus;
  }): Promise<CommercePayment>;
  findSucceededPaymentByOrderId(orderId: number): Promise<CommercePayment | null>;
  sumSucceededPaymentsByDate(channel: CommercePaymentChannel, billDate: string): Promise<number>;

  adjustEntitlement(input: {
    tenantId: number;
    userId: number;
    entitlementType: CommerceEntitlementType;
    resourceId: number;
    deltaQuota: number;
    validDays?: number;
    sourceType: CommerceLedgerSourceType;
    sourceId: string;
  }): Promise<CommerceEntitlement>;
  listEntitlements(tenantId: number, userId: number): Promise<CommerceEntitlement[]>;
  findEntitlement(
    tenantId: number,
    userId: number,
    entitlementType: CommerceEntitlementType,
    resourceId: number,
  ): Promise<CommerceEntitlement | null>;

  createRefund(input: {
    orderId: number;
    paymentId: number;
    refundNo: string;
    amount: number;
    status: CommerceRefundStatus;
    reason: string;
  }): Promise<CommerceRefund>;

  saveReconciliation(input: {
    channel: CommercePaymentChannel;
    billDate: string;
    localAmount: number;
    channelAmount: number;
    differenceAmount: number;
    result: CommerceReconciliationResult;
  }): Promise<CommerceReconciliation>;
}
