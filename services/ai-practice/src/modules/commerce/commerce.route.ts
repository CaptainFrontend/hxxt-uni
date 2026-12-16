import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { CommerceService } from './commerce.service.js';

const createProductSchema = z.object({
  product_type: z.enum(['course', 'plan', 'practice_pack']),
  name: z.string().min(1).max(160),
  resource_id: z.coerce.number().int().min(0).optional(),
  sku_code: z.string().min(2).max(64),
  price_amount: z.number().int().min(0),
  currency: z.string().min(3).max(10).optional(),
  entitlement_quota: z.number().int().positive().optional(),
  valid_days: z.number().int().positive().optional(),
});

const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        sku_code: z.string().min(1),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1),
});

const paymentCallbackSchema = z.object({
  channel: z.enum(['wechat', 'alipay', 'bank', 'mock']),
  event_id: z.string().min(1).max(128),
  order_no: z.string().min(1).max(64),
  channel_trade_no: z.string().min(1).max(128),
  amount: z.number().int().min(0),
  signature: z.string().min(16).max(256),
});

const consumeEntitlementSchema = z.object({
  entitlement_type: z.enum(['course_access', 'practice_credits', 'plan']),
  resource_id: z.coerce.number().int().min(0).default(0),
  amount: z.number().int().positive().default(1),
  source_id: z.string().min(1).max(100),
});

const refundSchema = z.object({
  order_no: z.string().min(1).max(64),
  reason: z.string().min(1).max(255),
});

const reconcileSchema = z.object({
  channel: z.enum(['wechat', 'alipay', 'bank', 'mock']),
  bill_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  channel_amount: z.number().int().min(0),
});

export function registerCommerceRoutes(
  app: FastifyInstance,
  commerceService: CommerceService,
  iamService: IamService,
): void {
  app.get('/api/v2/commerce/products', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const list = await commerceService.listProducts(ctx.tenantId);
    return reply.send({ code: 0, message: 'success', data: { list } });
  });

  app.post('/api/v2/commerce/products', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = createProductSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`商品参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const result = await commerceService.createProductWithSku({
      tenantId: ctx.tenantId,
      productType: parsed.data.product_type,
      name: parsed.data.name,
      resourceId: parsed.data.resource_id,
      skuCode: parsed.data.sku_code,
      priceAmount: parsed.data.price_amount,
      currency: parsed.data.currency,
      entitlementQuota: parsed.data.entitlement_quota,
      validDays: parsed.data.valid_days,
    });
    return reply.send({ code: 0, message: 'success', data: result });
  });

  app.post('/api/v2/commerce/orders', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = createOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`下单参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const order = await commerceService.createOrder({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      items: parsed.data.items.map((i) => ({
        skuCode: i.sku_code,
        quantity: i.quantity,
      })),
    });
    return reply.send({ code: 0, message: 'success', data: order });
  });

  app.post<{ Params: { orderNo: string } }>(
    '/api/v2/commerce/orders/:orderNo/cancel',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const order = await commerceService.cancelOrder(
        ctx.tenantId,
        ctx.userId,
        request.params.orderNo,
      );
      return reply.send({ code: 0, message: 'success', data: order });
    },
  );

  app.post('/api/v2/commerce/payments/callback', async (request, reply) => {
    const parsed = paymentCallbackSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`支付回调参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const result = await commerceService.handlePaymentCallback({
      channel: parsed.data.channel,
      eventId: parsed.data.event_id,
      orderNo: parsed.data.order_no,
      channelTradeNo: parsed.data.channel_trade_no,
      amount: parsed.data.amount,
      signature: parsed.data.signature,
    });
    return reply.send({ code: 0, message: 'success', data: result });
  });

  app.get('/api/v2/commerce/entitlements', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const list = await commerceService.listEntitlements(ctx.tenantId, ctx.userId);
    return reply.send({ code: 0, message: 'success', data: { list } });
  });

  app.post('/api/v2/commerce/entitlements/consume', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = consumeEntitlementSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`权益扣减参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const updated = await commerceService.consumeEntitlement({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      entitlementType: parsed.data.entitlement_type,
      resourceId: parsed.data.resource_id,
      amount: parsed.data.amount,
      sourceId: parsed.data.source_id,
    });
    return reply.send({ code: 0, message: 'success', data: updated });
  });

  app.post('/api/v2/commerce/refunds', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = refundSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`退款参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const refund = await commerceService.requestRefund({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      orderNo: parsed.data.order_no,
      reason: parsed.data.reason,
    });
    return reply.send({ code: 0, message: 'success', data: refund });
  });

  app.post('/api/v2/commerce/reconciliations', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = reconcileSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`对账参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const recon = await commerceService.reconcile({
      channel: parsed.data.channel,
      billDate: parsed.data.bill_date,
      channelAmount: parsed.data.channel_amount,
    });
    return reply.send({ code: 0, message: 'success', data: recon });
  });
}
