import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { CommerceRepository, SkuWithProduct } from './commerce.repository.js';
import type {
  CommerceEntitlement,
  CommerceEntitlementStatus,
  CommerceEntitlementType,
  CommerceLedgerSourceType,
  CommerceOrder,
  CommerceOrderItem,
  CommerceOrderStatus,
  CommercePayment,
  CommercePaymentChannel,
  CommercePaymentStatus,
  CommerceProduct,
  CommerceProductType,
  CommerceReconciliation,
  CommerceReconciliationResult,
  CommerceRefund,
  CommerceRefundStatus,
  CommerceSku,
  CreateProductWithSkuInput,
} from './commerce.types.js';

interface ProductRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  product_type: CommerceProductType;
  name: string;
  resource_id: number;
  status: number;
}

interface SkuRow extends RowDataPacket {
  id: number;
  product_id: number;
  sku_code: string;
  price_amount: number;
  currency: string;
  entitlement_quota: number;
  valid_days: number;
}

interface OrderRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  user_id: number;
  order_no: string;
  total_amount: number;
  currency: string;
  status: CommerceOrderStatus;
  created_at: Date | string;
}

interface OrderItemRow extends RowDataPacket {
  id: number;
  order_id: number;
  product_id: number;
  sku_id: number;
  quantity: number;
  unit_price: number;
}

interface PaymentRow extends RowDataPacket {
  id: number;
  order_id: number;
  channel: CommercePaymentChannel;
  channel_trade_no: string;
  amount: number;
  status: CommercePaymentStatus;
}

interface EntitlementRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  user_id: number;
  entitlement_type: CommerceEntitlementType;
  resource_id: number;
  quota: number;
  status: CommerceEntitlementStatus;
  expires_at: Date | string | null;
}

interface SumRow extends RowDataPacket {
  total: string | number | null;
}

interface ReconRow extends RowDataPacket {
  id: number;
  channel: CommercePaymentChannel;
  bill_date: Date | string;
  local_amount: number;
  channel_amount: number;
  difference_amount: number;
  result: CommerceReconciliationResult;
}

function toIsoString(val: Date | string): string {
  return val instanceof Date ? val.toISOString() : String(val);
}

export class MysqlCommerceRepository implements CommerceRepository {
  public constructor(private readonly pool: Pool) {}

  public async createProductWithSku(
    input: CreateProductWithSkuInput,
  ): Promise<{ product: CommerceProduct; sku: CommerceSku }> {
    const [prodRes] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO commerce_products (tenant_id, product_type, name, resource_id, status)
       VALUES (?, ?, ?, ?, 1)`,
      [input.tenantId, input.productType, input.name, input.resourceId ?? 0],
    );
    const productId = Number(prodRes.insertId);
    const currency = input.currency ?? 'CNY';
    const entitlementQuota = input.entitlementQuota ?? 1;
    const validDays = input.validDays ?? 365;

    const [skuRes] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO commerce_skus (product_id, sku_code, price_amount, currency, entitlement_quota, valid_days)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [productId, input.skuCode, input.priceAmount, currency, entitlementQuota, validDays],
    );

    return {
      product: {
        id: productId,
        tenantId: input.tenantId,
        productType: input.productType,
        name: input.name,
        resourceId: input.resourceId ?? 0,
        status: 1,
      },
      sku: {
        id: Number(skuRes.insertId),
        productId,
        skuCode: input.skuCode,
        priceAmount: input.priceAmount,
        currency,
        entitlementQuota,
        validDays,
      },
    };
  }

  public async listProducts(
    tenantId: number,
  ): Promise<Array<{ product: CommerceProduct; skus: CommerceSku[] }>> {
    const [products] = await this.pool.query<ProductRow[]>(
      `SELECT id, tenant_id, product_type, name, resource_id, status
       FROM commerce_products
       WHERE tenant_id = ? AND status = 1
       ORDER BY id DESC`,
      [tenantId],
    );
    const result: Array<{ product: CommerceProduct; skus: CommerceSku[] }> = [];
    for (const p of products) {
      const [skus] = await this.pool.query<SkuRow[]>(
        `SELECT id, product_id, sku_code, price_amount, currency, entitlement_quota, valid_days
         FROM commerce_skus
         WHERE product_id = ?`,
        [p.id],
      );
      result.push({
        product: {
          id: Number(p.id),
          tenantId: Number(p.tenant_id),
          productType: p.product_type,
          name: p.name,
          resourceId: Number(p.resource_id),
          status: Number(p.status),
        },
        skus: skus.map((s) => ({
          id: Number(s.id),
          productId: Number(s.product_id),
          skuCode: s.sku_code,
          priceAmount: Number(s.price_amount),
          currency: s.currency,
          entitlementQuota: Number(s.entitlement_quota),
          validDays: Number(s.valid_days),
        })),
      });
    }
    return result;
  }

  public async findSkuByCode(tenantId: number, skuCode: string): Promise<SkuWithProduct | null> {
    const [rows] = await this.pool.query<
      Array<
        RowDataPacket & {
          sku_id: number;
          sku_code: string;
          price_amount: number;
          currency: string;
          entitlement_quota: number;
          valid_days: number;
          product_id: number;
          tenant_id: number;
          product_type: CommerceProductType;
          product_name: string;
          resource_id: number;
          product_status: number;
        }
      >
    >(
      `SELECT s.id AS sku_id, s.sku_code, s.price_amount, s.currency, s.entitlement_quota, s.valid_days,
              p.id AS product_id, p.tenant_id, p.product_type, p.name AS product_name, p.resource_id, p.status AS product_status
       FROM commerce_skus s
       INNER JOIN commerce_products p ON p.id = s.product_id
       WHERE s.sku_code = ? AND p.tenant_id = ? AND p.status = 1
       LIMIT 1`,
      [skuCode, tenantId],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }
    return {
      sku: {
        id: Number(row.sku_id),
        productId: Number(row.product_id),
        skuCode: row.sku_code,
        priceAmount: Number(row.price_amount),
        currency: row.currency,
        entitlementQuota: Number(row.entitlement_quota),
        validDays: Number(row.valid_days),
      },
      product: {
        id: Number(row.product_id),
        tenantId: Number(row.tenant_id),
        productType: row.product_type,
        name: row.product_name,
        resourceId: Number(row.resource_id),
        status: Number(row.product_status),
      },
    };
  }

  public async findSkuById(skuId: number): Promise<SkuWithProduct | null> {
    const [rows] = await this.pool.query<
      Array<
        RowDataPacket & {
          sku_id: number;
          sku_code: string;
          price_amount: number;
          currency: string;
          entitlement_quota: number;
          valid_days: number;
          product_id: number;
          tenant_id: number;
          product_type: CommerceProductType;
          product_name: string;
          resource_id: number;
          product_status: number;
        }
      >
    >(
      `SELECT s.id AS sku_id, s.sku_code, s.price_amount, s.currency, s.entitlement_quota, s.valid_days,
              p.id AS product_id, p.tenant_id, p.product_type, p.name AS product_name, p.resource_id, p.status AS product_status
       FROM commerce_skus s
       INNER JOIN commerce_products p ON p.id = s.product_id
       WHERE s.id = ?
       LIMIT 1`,
      [skuId],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }
    return {
      sku: {
        id: Number(row.sku_id),
        productId: Number(row.product_id),
        skuCode: row.sku_code,
        priceAmount: Number(row.price_amount),
        currency: row.currency,
        entitlementQuota: Number(row.entitlement_quota),
        validDays: Number(row.valid_days),
      },
      product: {
        id: Number(row.product_id),
        tenantId: Number(row.tenant_id),
        productType: row.product_type,
        name: row.product_name,
        resourceId: Number(row.resource_id),
        status: Number(row.product_status),
      },
    };
  }

  public async createOrder(input: {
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
  }): Promise<CommerceOrder> {
    const [orderRes] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO commerce_orders (tenant_id, user_id, order_no, total_amount, currency, status)
       VALUES (?, ?, ?, ?, ?, 'PENDING')`,
      [input.tenantId, input.userId, input.orderNo, input.totalAmount, input.currency],
    );
    const orderId = Number(orderRes.insertId);
    const items: CommerceOrderItem[] = [];
    for (const item of input.items) {
      const [itemRes] = await this.pool.query<ResultSetHeader>(
        `INSERT INTO commerce_order_items (order_id, product_id, sku_id, quantity, unit_price)
         VALUES (?, ?, ?, ?, ?)`,
        [orderId, item.productId, item.skuId, item.quantity, item.unitPrice],
      );
      items.push({
        id: Number(itemRes.insertId),
        orderId,
        productId: item.productId,
        skuId: item.skuId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      });
    }

    return {
      id: orderId,
      tenantId: input.tenantId,
      userId: input.userId,
      orderNo: input.orderNo,
      totalAmount: input.totalAmount,
      currency: input.currency,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      items,
    };
  }

  public async findOrderByNo(orderNo: string): Promise<CommerceOrder | null> {
    const [rows] = await this.pool.query<OrderRow[]>(
      `SELECT id, tenant_id, user_id, order_no, total_amount, currency, status, created_at
       FROM commerce_orders
       WHERE order_no = ?
       LIMIT 1`,
      [orderNo],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }
    const items = await this.listOrderItems(Number(row.id));
    return {
      id: Number(row.id),
      tenantId: Number(row.tenant_id),
      userId: Number(row.user_id),
      orderNo: row.order_no,
      totalAmount: Number(row.total_amount),
      currency: row.currency,
      status: row.status,
      createdAt: toIsoString(row.created_at),
      items,
    };
  }

  public async listOrderItems(orderId: number): Promise<CommerceOrderItem[]> {
    const [rows] = await this.pool.query<OrderItemRow[]>(
      `SELECT id, order_id, product_id, sku_id, quantity, unit_price
       FROM commerce_order_items
       WHERE order_id = ?`,
      [orderId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      orderId: Number(r.order_id),
      productId: Number(r.product_id),
      skuId: Number(r.sku_id),
      quantity: Number(r.quantity),
      unitPrice: Number(r.unit_price),
    }));
  }

  public async updateOrderStatus(orderId: number, status: CommerceOrderStatus): Promise<void> {
    await this.pool.query(`UPDATE commerce_orders SET status = ? WHERE id = ?`, [status, orderId]);
  }

  public async recordCallbackEvent(
    channel: CommercePaymentChannel,
    eventId: string,
    payloadHash: string,
  ): Promise<boolean> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT IGNORE INTO commerce_payment_callbacks (channel, event_id, payload_hash)
       VALUES (?, ?, ?)`,
      [channel, eventId, payloadHash],
    );
    return res.affectedRows > 0;
  }

  public async createPayment(input: {
    orderId: number;
    channel: CommercePaymentChannel;
    channelTradeNo: string;
    amount: number;
    status: CommercePaymentStatus;
  }): Promise<CommercePayment> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO commerce_payments (order_id, channel, channel_trade_no, amount, status)
       VALUES (?, ?, ?, ?, ?)`,
      [input.orderId, input.channel, input.channelTradeNo, input.amount, input.status],
    );
    return {
      id: Number(res.insertId),
      orderId: input.orderId,
      channel: input.channel,
      channelTradeNo: input.channelTradeNo,
      amount: input.amount,
      status: input.status,
    };
  }

  public async findSucceededPaymentByOrderId(orderId: number): Promise<CommercePayment | null> {
    const [rows] = await this.pool.query<PaymentRow[]>(
      `SELECT id, order_id, channel, channel_trade_no, amount, status
       FROM commerce_payments
       WHERE order_id = ? AND status = 'SUCCEEDED'
       ORDER BY id DESC
       LIMIT 1`,
      [orderId],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }
    return {
      id: Number(row.id),
      orderId: Number(row.order_id),
      channel: row.channel,
      channelTradeNo: row.channel_trade_no,
      amount: Number(row.amount),
      status: row.status,
    };
  }

  public async sumSucceededPaymentsByDate(
    channel: CommercePaymentChannel,
    billDate: string,
  ): Promise<number> {
    const [rows] = await this.pool.query<SumRow[]>(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM commerce_payments
       WHERE channel = ? AND status = 'SUCCEEDED' AND DATE(created_at) = ?`,
      [channel, billDate],
    );
    return Number(rows[0]?.total ?? 0);
  }

  public async adjustEntitlement(input: {
    tenantId: number;
    userId: number;
    entitlementType: CommerceEntitlementType;
    resourceId: number;
    deltaQuota: number;
    validDays?: number;
    sourceType: CommerceLedgerSourceType;
    sourceId: string;
  }): Promise<CommerceEntitlement> {
    const expiresAt = input.validDays
      ? new Date(Date.now() + input.validDays * 86_400_000)
          .toISOString()
          .slice(0, 19)
          .replace('T', ' ')
      : null;

    await this.pool.query(
      `INSERT INTO commerce_entitlements (tenant_id, user_id, entitlement_type, resource_id, quota, status, expires_at)
       VALUES (?, ?, ?, ?, GREATEST(0, ?), 'ACTIVE', ?)
       ON DUPLICATE KEY UPDATE
         quota = GREATEST(0, quota + ?),
         status = 'ACTIVE',
         expires_at = COALESCE(VALUES(expires_at), expires_at)`,
      [
        input.tenantId,
        input.userId,
        input.entitlementType,
        input.resourceId,
        input.deltaQuota,
        expiresAt,
        input.deltaQuota,
      ],
    );

    const ent = await this.findEntitlement(
      input.tenantId,
      input.userId,
      input.entitlementType,
      input.resourceId,
    );
    if (!ent) {
      throw new Error('Failed to load adjusted entitlement');
    }

    await this.pool.query(
      `INSERT INTO commerce_entitlement_ledgers (entitlement_id, change_amount, source_type, source_id)
       VALUES (?, ?, ?, ?)`,
      [ent.id, input.deltaQuota, input.sourceType, input.sourceId],
    );

    return ent;
  }

  public async listEntitlements(tenantId: number, userId: number): Promise<CommerceEntitlement[]> {
    const [rows] = await this.pool.query<EntitlementRow[]>(
      `SELECT id, tenant_id, user_id, entitlement_type, resource_id, quota, status, expires_at
       FROM commerce_entitlements
       WHERE tenant_id = ? AND user_id = ?
       ORDER BY id DESC`,
      [tenantId, userId],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      userId: Number(r.user_id),
      entitlementType: r.entitlement_type,
      resourceId: Number(r.resource_id),
      quota: Number(r.quota),
      status: r.status,
      expiresAt: r.expires_at ? toIsoString(r.expires_at) : null,
    }));
  }

  public async findEntitlement(
    tenantId: number,
    userId: number,
    entitlementType: CommerceEntitlementType,
    resourceId: number,
  ): Promise<CommerceEntitlement | null> {
    const [rows] = await this.pool.query<EntitlementRow[]>(
      `SELECT id, tenant_id, user_id, entitlement_type, resource_id, quota, status, expires_at
       FROM commerce_entitlements
       WHERE tenant_id = ? AND user_id = ? AND entitlement_type = ? AND resource_id = ?
       LIMIT 1`,
      [tenantId, userId, entitlementType, resourceId],
    );
    const r = rows[0];
    if (!r) {
      return null;
    }
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      userId: Number(r.user_id),
      entitlementType: r.entitlement_type,
      resourceId: Number(r.resource_id),
      quota: Number(r.quota),
      status: r.status,
      expiresAt: r.expires_at ? toIsoString(r.expires_at) : null,
    };
  }

  public async createRefund(input: {
    orderId: number;
    paymentId: number;
    refundNo: string;
    amount: number;
    status: CommerceRefundStatus;
    reason: string;
  }): Promise<CommerceRefund> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO commerce_refunds (order_id, payment_id, refund_no, amount, status, reason)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [input.orderId, input.paymentId, input.refundNo, input.amount, input.status, input.reason],
    );
    return {
      id: Number(res.insertId),
      orderId: input.orderId,
      paymentId: input.paymentId,
      refundNo: input.refundNo,
      amount: input.amount,
      status: input.status,
      reason: input.reason,
    };
  }

  public async saveReconciliation(input: {
    channel: CommercePaymentChannel;
    billDate: string;
    localAmount: number;
    channelAmount: number;
    differenceAmount: number;
    result: CommerceReconciliationResult;
  }): Promise<CommerceReconciliation> {
    await this.pool.query(
      `INSERT INTO commerce_reconciliations (channel, bill_date, local_amount, channel_amount, difference_amount, result)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         local_amount = VALUES(local_amount),
         channel_amount = VALUES(channel_amount),
         difference_amount = VALUES(difference_amount),
         result = VALUES(result)`,
      [
        input.channel,
        input.billDate,
        input.localAmount,
        input.channelAmount,
        input.differenceAmount,
        input.result,
      ],
    );
    const [rows] = await this.pool.query<ReconRow[]>(
      `SELECT id, channel, bill_date, local_amount, channel_amount, difference_amount, result
       FROM commerce_reconciliations
       WHERE channel = ? AND bill_date = ?
       LIMIT 1`,
      [input.channel, input.billDate],
    );
    const r = rows[0];
    if (!r) {
      throw new Error('Failed to load reconciliation');
    }
    return {
      id: Number(r.id),
      channel: r.channel,
      billDate:
        typeof r.bill_date === 'string' ? r.bill_date : r.bill_date.toISOString().slice(0, 10),
      localAmount: Number(r.local_amount),
      channelAmount: Number(r.channel_amount),
      differenceAmount: Number(r.difference_amount),
      result: r.result,
    };
  }
}
