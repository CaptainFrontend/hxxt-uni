import crypto from 'node:crypto';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { CommerceRepository } from './commerce.repository.js';
import type {
  CommerceEntitlement,
  CommerceEntitlementType,
  CommerceOrder,
  CommercePaymentChannel,
  CommerceProduct,
  CommerceProductType,
  CommerceReconciliation,
  CommerceRefund,
  CommerceSku,
  CreateOrderInput,
  CreateProductWithSkuInput,
  PaymentCallbackInput,
  PaymentCallbackResult,
  ReconcileInput,
  RequestRefundInput,
} from './commerce.types.js';

function mapProductTypeToEntitlement(productType: CommerceProductType): CommerceEntitlementType {
  if (productType === 'course') {
    return 'course_access';
  }
  if (productType === 'plan') {
    return 'plan';
  }
  return 'practice_credits';
}

export class CommerceService {
  public constructor(
    private readonly repo: CommerceRepository,
    private readonly callbackSecret: string,
  ) {}

  public signPaymentCallback(payload: {
    channel: CommercePaymentChannel;
    eventId: string;
    orderNo: string;
    channelTradeNo: string;
    amount: number;
  }): string {
    const canonical = `${payload.channel}|${payload.eventId}|${payload.orderNo}|${payload.channelTradeNo}|${payload.amount}`;
    return crypto.createHmac('sha256', this.callbackSecret).update(canonical).digest('hex');
  }

  public async createProductWithSku(
    input: CreateProductWithSkuInput,
  ): Promise<{ product: CommerceProduct; sku: CommerceSku }> {
    if (!Number.isInteger(input.priceAmount) || input.priceAmount < 0) {
      throw new AppError('商品价格必须为非负整数（最小货币单位：分）', ErrorCode.BAD_REQUEST, 400);
    }
    return this.repo.createProductWithSku(input);
  }

  public async listProducts(
    tenantId: number,
  ): Promise<Array<{ product: CommerceProduct; skus: CommerceSku[] }>> {
    return this.repo.listProducts(tenantId);
  }

  public async createOrder(input: CreateOrderInput): Promise<CommerceOrder> {
    if (input.items.length === 0) {
      throw new AppError('订单商品明细不能为空', ErrorCode.BAD_REQUEST, 400);
    }

    let totalAmount = 0;
    let currency = 'CNY';
    const orderItems: Array<{
      productId: number;
      skuId: number;
      quantity: number;
      unitPrice: number;
    }> = [];

    for (const reqItem of input.items) {
      if (!Number.isInteger(reqItem.quantity) || reqItem.quantity <= 0) {
        throw new AppError('购买数量必须为正整数', ErrorCode.BAD_REQUEST, 400);
      }
      const found = await this.repo.findSkuByCode(input.tenantId, reqItem.skuCode);
      if (!found) {
        throw new AppError(`未找到有效 SKU: ${reqItem.skuCode}`, ErrorCode.NOT_FOUND, 404);
      }
      currency = found.sku.currency;
      totalAmount += found.sku.priceAmount * reqItem.quantity;
      orderItems.push({
        productId: found.product.id,
        skuId: found.sku.id,
        quantity: reqItem.quantity,
        unitPrice: found.sku.priceAmount,
      });
    }

    const orderNo = `ORD${Date.now()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    return this.repo.createOrder({
      tenantId: input.tenantId,
      userId: input.userId,
      orderNo,
      totalAmount,
      currency,
      items: orderItems,
    });
  }

  public async cancelOrder(
    tenantId: number,
    userId: number,
    orderNo: string,
  ): Promise<CommerceOrder> {
    const order = await this.repo.findOrderByNo(orderNo);
    if (!order || order.tenantId !== tenantId || order.userId !== userId) {
      throw new AppError('订单不存在或无权操作', ErrorCode.NOT_FOUND, 404);
    }
    if (order.status !== 'PENDING') {
      throw new AppError(`当前订单状态 ${order.status} 不允许取消`, ErrorCode.CONFLICT, 409);
    }
    await this.repo.updateOrderStatus(order.id, 'CANCELLED');
    return { ...order, status: 'CANCELLED' };
  }

  public async handlePaymentCallback(input: PaymentCallbackInput): Promise<PaymentCallbackResult> {
    if (!Number.isInteger(input.amount) || input.amount < 0) {
      throw new AppError('支付回调金额必须为整数（分）', ErrorCode.BAD_REQUEST, 400);
    }

    const expectedSig = this.signPaymentCallback({
      channel: input.channel,
      eventId: input.eventId,
      orderNo: input.orderNo,
      channelTradeNo: input.channelTradeNo,
      amount: input.amount,
    });
    const actualBuf = Buffer.from(input.signature, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (
      actualBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(actualBuf, expectedBuf)
    ) {
      throw new AppError('支付回调验签失败', ErrorCode.UNAUTHORIZED, 401);
    }

    const order = await this.repo.findOrderByNo(input.orderNo);
    if (!order) {
      throw new AppError('回调对应的订单不存在', ErrorCode.NOT_FOUND, 404);
    }
    if (order.totalAmount !== input.amount) {
      throw new AppError('支付金额与订单金额不一致', ErrorCode.BAD_REQUEST, 400);
    }

    const payloadHash = crypto.createHash('sha256').update(JSON.stringify(input)).digest('hex');

    const inserted = await this.repo.recordCallbackEvent(input.channel, input.eventId, payloadHash);
    if (!inserted) {
      const existingPayment = await this.repo.findSucceededPaymentByOrderId(order.id);
      if (!existingPayment) {
        throw new AppError('重复回调但未找到对应支付单', ErrorCode.CONFLICT, 409);
      }
      return {
        idempotentReplay: true,
        order,
        payment: existingPayment,
        entitlementsGranted: [],
      };
    }

    if (order.status === 'PAID') {
      const existingPayment = await this.repo.findSucceededPaymentByOrderId(order.id);
      if (existingPayment) {
        return {
          idempotentReplay: true,
          order,
          payment: existingPayment,
          entitlementsGranted: [],
        };
      }
    }

    if (order.status !== 'PENDING') {
      throw new AppError(`订单状态 ${order.status} 无法完成支付`, ErrorCode.CONFLICT, 409);
    }

    const payment = await this.repo.createPayment({
      orderId: order.id,
      channel: input.channel,
      channelTradeNo: input.channelTradeNo,
      amount: input.amount,
      status: 'SUCCEEDED',
    });
    await this.repo.updateOrderStatus(order.id, 'PAID');

    const items = order.items ?? (await this.repo.listOrderItems(order.id));
    const entitlementsGranted: CommerceEntitlement[] = [];
    for (const item of items) {
      const skuInfo = await this.repo.findSkuById(item.skuId);
      if (!skuInfo) {
        continue;
      }
      const entitlementType = mapProductTypeToEntitlement(skuInfo.product.productType);
      const granted = await this.repo.adjustEntitlement({
        tenantId: order.tenantId,
        userId: order.userId,
        entitlementType,
        resourceId: skuInfo.product.resourceId,
        deltaQuota: skuInfo.sku.entitlementQuota * item.quantity,
        validDays: skuInfo.sku.validDays,
        sourceType: 'ORDER_PAID',
        sourceId: order.orderNo,
      });
      entitlementsGranted.push(granted);
    }

    return {
      idempotentReplay: false,
      order: { ...order, status: 'PAID' },
      payment,
      entitlementsGranted,
    };
  }

  public async listEntitlements(tenantId: number, userId: number): Promise<CommerceEntitlement[]> {
    return this.repo.listEntitlements(tenantId, userId);
  }

  public async consumeEntitlement(input: {
    tenantId: number;
    userId: number;
    entitlementType: CommerceEntitlementType;
    resourceId: number;
    amount: number;
    sourceId: string;
  }): Promise<CommerceEntitlement> {
    if (!Number.isInteger(input.amount) || input.amount <= 0) {
      throw new AppError('扣减额度必须为正整数', ErrorCode.BAD_REQUEST, 400);
    }
    const current = await this.repo.findEntitlement(
      input.tenantId,
      input.userId,
      input.entitlementType,
      input.resourceId,
    );
    if (!current || current.status !== 'ACTIVE' || current.quota < input.amount) {
      throw new AppError('用户可用权益额度不足', ErrorCode.FORBIDDEN, 403);
    }
    return this.repo.adjustEntitlement({
      tenantId: input.tenantId,
      userId: input.userId,
      entitlementType: input.entitlementType,
      resourceId: input.resourceId,
      deltaQuota: -input.amount,
      sourceType: 'USAGE',
      sourceId: input.sourceId,
    });
  }

  public async requestRefund(input: RequestRefundInput): Promise<CommerceRefund> {
    const order = await this.repo.findOrderByNo(input.orderNo);
    if (!order || order.tenantId !== input.tenantId || order.userId !== input.userId) {
      throw new AppError('订单不存在或无权退款', ErrorCode.NOT_FOUND, 404);
    }
    if (order.status !== 'PAID') {
      throw new AppError(`当前订单状态 ${order.status} 无法申请退款`, ErrorCode.CONFLICT, 409);
    }
    const payment = await this.repo.findSucceededPaymentByOrderId(order.id);
    if (!payment) {
      throw new AppError('未找到该订单的成功支付记录', ErrorCode.NOT_FOUND, 404);
    }

    const refundNo = `RFD${Date.now()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const refund = await this.repo.createRefund({
      orderId: order.id,
      paymentId: payment.id,
      refundNo,
      amount: order.totalAmount,
      status: 'REFUNDED',
      reason: input.reason,
    });
    await this.repo.updateOrderStatus(order.id, 'REFUNDED');

    const items = order.items ?? (await this.repo.listOrderItems(order.id));
    for (const item of items) {
      const skuInfo = await this.repo.findSkuById(item.skuId);
      if (!skuInfo) {
        continue;
      }
      await this.repo.adjustEntitlement({
        tenantId: order.tenantId,
        userId: order.userId,
        entitlementType: mapProductTypeToEntitlement(skuInfo.product.productType),
        resourceId: skuInfo.product.resourceId,
        deltaQuota: -(skuInfo.sku.entitlementQuota * item.quantity),
        sourceType: 'REFUND',
        sourceId: refundNo,
      });
    }

    return refund;
  }

  public async reconcile(input: ReconcileInput): Promise<CommerceReconciliation> {
    if (!Number.isInteger(input.channelAmount) || input.channelAmount < 0) {
      throw new AppError('渠道对账金额必须为非负整数（分）', ErrorCode.BAD_REQUEST, 400);
    }
    const localAmount = await this.repo.sumSucceededPaymentsByDate(input.channel, input.billDate);
    const differenceAmount = localAmount - input.channelAmount;
    const result = differenceAmount === 0 ? 'MATCHED' : 'MISMATCHED';

    return this.repo.saveReconciliation({
      channel: input.channel,
      billDate: input.billDate,
      localAmount,
      channelAmount: input.channelAmount,
      differenceAmount,
      result,
    });
  }
}
