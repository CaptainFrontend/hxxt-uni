import { describe, expect, it } from 'vitest';
import type {
  CommerceRepository,
  SkuWithProduct,
} from '../src/modules/commerce/commerce.repository.js';
import { CommerceService } from '../src/modules/commerce/commerce.service.js';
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
} from '../src/modules/commerce/commerce.types.js';
import type { LmsRepository } from '../src/modules/lms/lms.repository.js';
import { LmsService } from '../src/modules/lms/lms.service.js';
import type {
  CreateLmsChapterInput,
  CreateLmsClassInput,
  CreateLmsCourseInput,
  CreateLmsExamInput,
  CreateLmsPlanInput,
  LmsCertificate,
  LmsClass,
  LmsClassMember,
  LmsCourse,
  LmsCourseChapter,
  LmsExam,
  LmsExamAttempt,
  LmsExamAttemptStatus,
  LmsExamQuestion,
  LmsLearningPlan,
  LmsLearningRecord,
  LmsLearningStatus,
  LmsLearningTask,
} from '../src/modules/lms/lms.types.js';

class InMemoryLmsRepository implements LmsRepository {
  private seq = 1;
  private readonly courses = new Map<number, LmsCourse>();
  private readonly chapters: LmsCourseChapter[] = [];
  private readonly classes = new Map<number, LmsClass>();
  private readonly records = new Map<string, LmsLearningRecord>();
  private readonly exams = new Map<number, LmsExam>();
  private readonly examQuestions = new Map<number, LmsExamQuestion[]>();
  private readonly certsByNo = new Map<string, LmsCertificate>();

  public async createCourse(input: CreateLmsCourseInput): Promise<LmsCourse> {
    const course: LmsCourse = {
      id: this.seq++,
      tenantId: input.tenantId,
      categoryId: input.categoryId ?? 0,
      title: input.title,
      cover: input.cover ?? '',
      description: input.description ?? '',
      status: input.status ?? 'PUBLISHED',
      version: 1,
      createdAt: new Date().toISOString(),
    };
    this.courses.set(course.id, course);
    return course;
  }

  public async findCourseById(tenantId: number, courseId: number): Promise<LmsCourse | null> {
    const c = this.courses.get(courseId);
    return c && c.tenantId === tenantId ? c : null;
  }

  public async listCourses(tenantId: number): Promise<LmsCourse[]> {
    return Array.from(this.courses.values()).filter((c) => c.tenantId === tenantId);
  }

  public async saveCourseVersionSnapshot(): Promise<void> {}

  public async createChapter(input: CreateLmsChapterInput): Promise<LmsCourseChapter> {
    const ch: LmsCourseChapter = {
      id: this.seq++,
      courseId: input.courseId,
      parentId: input.parentId ?? 0,
      title: input.title,
      sort: input.sort ?? 0,
      resourceType: input.resourceType ?? 'video',
      resourceRef: input.resourceRef ?? '',
    };
    this.chapters.push(ch);
    return ch;
  }

  public async listChaptersByCourse(courseId: number): Promise<LmsCourseChapter[]> {
    return this.chapters.filter((c) => c.courseId === courseId);
  }

  public async createClass(input: CreateLmsClassInput): Promise<LmsClass> {
    const cls: LmsClass = {
      id: this.seq++,
      tenantId: input.tenantId,
      name: input.name,
      courseId: input.courseId,
      teacherId: input.teacherId ?? 0,
      status: 1,
    };
    this.classes.set(cls.id, cls);
    return cls;
  }

  public async findClassById(tenantId: number, classId: number): Promise<LmsClass | null> {
    const cls = this.classes.get(classId);
    return cls && cls.tenantId === tenantId ? cls : null;
  }

  public async joinClass(classId: number, userId: number): Promise<LmsClassMember> {
    return {
      id: this.seq++,
      classId,
      userId,
      status: 1,
      joinedAt: new Date().toISOString(),
    };
  }

  public async createPlan(
    input: CreateLmsPlanInput,
  ): Promise<{ plan: LmsLearningPlan; tasks: LmsLearningTask[] }> {
    const planId = this.seq++;
    const tasks: LmsLearningTask[] = (input.tasks ?? []).map((t) => ({
      id: this.seq++,
      planId,
      taskType: t.taskType,
      resourceId: t.resourceId,
      deadline: t.deadline ?? null,
    }));
    return {
      plan: {
        id: planId,
        tenantId: input.tenantId,
        name: input.name,
        startAt: input.startAt ?? null,
        endAt: input.endAt ?? null,
        completionRule: input.completionRule ?? null,
      },
      tasks,
    };
  }

  public async upsertLearningRecord(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    chapterId: number;
    progress: number;
    status: LmsLearningStatus;
  }): Promise<LmsLearningRecord> {
    const key = `${input.userId}:${input.courseId}:${input.chapterId}`;
    const existing = this.records.get(key);
    const nextProgress = existing ? Math.max(existing.progress, input.progress) : input.progress;
    const rec: LmsLearningRecord = {
      id: existing?.id ?? this.seq++,
      tenantId: input.tenantId,
      userId: input.userId,
      courseId: input.courseId,
      chapterId: input.chapterId,
      progress: nextProgress,
      status: nextProgress >= 100 ? 'COMPLETED' : input.status,
      updatedAt: new Date().toISOString(),
    };
    this.records.set(key, rec);
    return rec;
  }

  public async listLearningRecords(
    tenantId: number,
    userId: number,
    courseId?: number,
  ): Promise<LmsLearningRecord[]> {
    return Array.from(this.records.values()).filter(
      (r) =>
        r.tenantId === tenantId &&
        r.userId === userId &&
        (courseId === undefined || r.courseId === courseId),
    );
  }

  public async createExam(
    input: CreateLmsExamInput,
  ): Promise<{ exam: LmsExam; questions: LmsExamQuestion[] }> {
    const exam: LmsExam = {
      id: this.seq++,
      tenantId: input.tenantId,
      courseId: input.courseId,
      name: input.name,
      passScore: input.passScore,
      duration: input.duration ?? 1800,
    };
    const questions: LmsExamQuestion[] = input.questions.map((q, idx) => ({
      id: this.seq++,
      examId: exam.id,
      questionId: q.questionId,
      stem: q.stem,
      correctAnswer: q.correctAnswer,
      score: q.score,
      sort: q.sort ?? idx + 1,
    }));
    this.exams.set(exam.id, exam);
    this.examQuestions.set(exam.id, questions);
    return { exam, questions };
  }

  public async findExamById(tenantId: number, examId: number): Promise<LmsExam | null> {
    const e = this.exams.get(examId);
    return e && e.tenantId === tenantId ? e : null;
  }

  public async listExamQuestions(examId: number): Promise<LmsExamQuestion[]> {
    return this.examQuestions.get(examId) ?? [];
  }

  public async createExamAttempt(input: {
    tenantId: number;
    examId: number;
    userId: number;
    score: number;
    status: LmsExamAttemptStatus;
    answers: Array<{ questionId: number; answer: string; score: number; feedback: string }>;
  }): Promise<LmsExamAttempt> {
    return {
      id: this.seq++,
      tenantId: input.tenantId,
      examId: input.examId,
      userId: input.userId,
      score: input.score,
      status: input.status,
      createdAt: new Date().toISOString(),
    };
  }

  public async issueCertificate(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    certificateNo: string;
  }): Promise<LmsCertificate> {
    const cert: LmsCertificate = {
      id: this.seq++,
      tenantId: input.tenantId,
      userId: input.userId,
      courseId: input.courseId,
      certificateNo: input.certificateNo,
      issuedAt: new Date().toISOString(),
    };
    this.certsByNo.set(cert.certificateNo, cert);
    return cert;
  }

  public async findCertificateByNo(certificateNo: string): Promise<LmsCertificate | null> {
    return this.certsByNo.get(certificateNo) ?? null;
  }
}

class InMemoryCommerceRepository implements CommerceRepository {
  private seq = 1;
  private readonly products = new Map<number, CommerceProduct>();
  private readonly skus = new Map<number, CommerceSku>();
  private readonly orders = new Map<string, CommerceOrder>();
  private readonly callbackEvents = new Set<string>();
  private readonly payments: Array<CommercePayment & { createdDate: string }> = [];
  private readonly entitlements = new Map<string, CommerceEntitlement>();
  public readonly ledgers: Array<{ entitlementId: number; delta: number; sourceType: string }> = [];

  public async createProductWithSku(
    input: CreateProductWithSkuInput,
  ): Promise<{ product: CommerceProduct; sku: CommerceSku }> {
    const product: CommerceProduct = {
      id: this.seq++,
      tenantId: input.tenantId,
      productType: input.productType,
      name: input.name,
      resourceId: input.resourceId ?? 0,
      status: 1,
    };
    const sku: CommerceSku = {
      id: this.seq++,
      productId: product.id,
      skuCode: input.skuCode,
      priceAmount: input.priceAmount,
      currency: input.currency ?? 'CNY',
      entitlementQuota: input.entitlementQuota ?? 1,
      validDays: input.validDays ?? 365,
    };
    this.products.set(product.id, product);
    this.skus.set(sku.id, sku);
    return { product, sku };
  }

  public async listProducts(
    tenantId: number,
  ): Promise<Array<{ product: CommerceProduct; skus: CommerceSku[] }>> {
    return Array.from(this.products.values())
      .filter((p) => p.tenantId === tenantId)
      .map((product) => ({
        product,
        skus: Array.from(this.skus.values()).filter((s) => s.productId === product.id),
      }));
  }

  public async findSkuByCode(tenantId: number, skuCode: string): Promise<SkuWithProduct | null> {
    for (const sku of this.skus.values()) {
      if (sku.skuCode === skuCode) {
        const product = this.products.get(sku.productId);
        if (product && product.tenantId === tenantId) {
          return { sku, product };
        }
      }
    }
    return null;
  }

  public async findSkuById(skuId: number): Promise<SkuWithProduct | null> {
    const sku = this.skus.get(skuId);
    if (!sku) {
      return null;
    }
    const product = this.products.get(sku.productId);
    return product ? { sku, product } : null;
  }

  public async createOrder(input: {
    tenantId: number;
    userId: number;
    orderNo: string;
    totalAmount: number;
    currency: string;
    items: Array<{ productId: number; skuId: number; quantity: number; unitPrice: number }>;
  }): Promise<CommerceOrder> {
    const orderId = this.seq++;
    const items: CommerceOrderItem[] = input.items.map((i) => ({
      id: this.seq++,
      orderId,
      productId: i.productId,
      skuId: i.skuId,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
    }));
    const order: CommerceOrder = {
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
    this.orders.set(order.orderNo, order);
    return order;
  }

  public async findOrderByNo(orderNo: string): Promise<CommerceOrder | null> {
    return this.orders.get(orderNo) ?? null;
  }

  public async listOrderItems(orderId: number): Promise<CommerceOrderItem[]> {
    for (const o of this.orders.values()) {
      if (o.id === orderId) {
        return o.items ?? [];
      }
    }
    return [];
  }

  public async updateOrderStatus(orderId: number, status: CommerceOrderStatus): Promise<void> {
    for (const o of this.orders.values()) {
      if (o.id === orderId) {
        o.status = status;
      }
    }
  }

  public async recordCallbackEvent(
    channel: CommercePaymentChannel,
    eventId: string,
  ): Promise<boolean> {
    const key = `${channel}:${eventId}`;
    if (this.callbackEvents.has(key)) {
      return false;
    }
    this.callbackEvents.add(key);
    return true;
  }

  public async createPayment(input: {
    orderId: number;
    channel: CommercePaymentChannel;
    channelTradeNo: string;
    amount: number;
    status: CommercePaymentStatus;
  }): Promise<CommercePayment> {
    const payment: CommercePayment & { createdDate: string } = {
      id: this.seq++,
      orderId: input.orderId,
      channel: input.channel,
      channelTradeNo: input.channelTradeNo,
      amount: input.amount,
      status: input.status,
      createdDate: new Date().toISOString().slice(0, 10),
    };
    this.payments.push(payment);
    return payment;
  }

  public async findSucceededPaymentByOrderId(orderId: number): Promise<CommercePayment | null> {
    return this.payments.find((p) => p.orderId === orderId && p.status === 'SUCCEEDED') ?? null;
  }

  public async sumSucceededPaymentsByDate(
    channel: CommercePaymentChannel,
    billDate: string,
  ): Promise<number> {
    return this.payments
      .filter(
        (p) => p.channel === channel && p.status === 'SUCCEEDED' && p.createdDate === billDate,
      )
      .reduce((acc, cur) => acc + cur.amount, 0);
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
    const key = `${input.tenantId}:${input.userId}:${input.entitlementType}:${input.resourceId}`;
    const existing = this.entitlements.get(key);
    const nextQuota = Math.max(0, (existing?.quota ?? 0) + input.deltaQuota);
    const ent: CommerceEntitlement = {
      id: existing?.id ?? this.seq++,
      tenantId: input.tenantId,
      userId: input.userId,
      entitlementType: input.entitlementType,
      resourceId: input.resourceId,
      quota: nextQuota,
      status: 'ACTIVE',
      expiresAt: existing?.expiresAt ?? null,
    };
    this.entitlements.set(key, ent);
    this.ledgers.push({
      entitlementId: ent.id,
      delta: input.deltaQuota,
      sourceType: input.sourceType,
    });
    return ent;
  }

  public async listEntitlements(tenantId: number, userId: number): Promise<CommerceEntitlement[]> {
    return Array.from(this.entitlements.values()).filter(
      (e) => e.tenantId === tenantId && e.userId === userId,
    );
  }

  public async findEntitlement(
    tenantId: number,
    userId: number,
    entitlementType: CommerceEntitlementType,
    resourceId: number,
  ): Promise<CommerceEntitlement | null> {
    return this.entitlements.get(`${tenantId}:${userId}:${entitlementType}:${resourceId}`) ?? null;
  }

  public async createRefund(input: {
    orderId: number;
    paymentId: number;
    refundNo: string;
    amount: number;
    status: CommerceRefundStatus;
    reason: string;
  }): Promise<CommerceRefund> {
    return {
      id: this.seq++,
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
    return {
      id: this.seq++,
      ...input,
    };
  }
}

describe('V2.0 Phase 2 — LMS & Commerce Closed Loop', () => {
  it('completes purchase -> idempotent payment callback -> entitlement -> LMS study -> exam pass & cert -> refund -> reconciliation', async () => {
    const lmsService = new LmsService(new InMemoryLmsRepository());
    const commerceRepo = new InMemoryCommerceRepository();
    const commerceService = new CommerceService(commerceRepo, 'unit-test-callback-secret');

    // 1. LMS 课程、章节、班级与考试配置
    const course = await lmsService.createCourse({
      tenantId: 1,
      title: '企业中层沟通与管理实战',
      description: 'V2.0 LMS 核心课程',
    });
    const chapter = await lmsService.addChapter(1, {
      courseId: course.id,
      title: '第一章：倾听与非暴力沟通',
      resourceType: 'video',
    });
    const cls = await lmsService.createClass({
      tenantId: 1,
      name: '2026春季管理训练营',
      courseId: course.id,
      teacherId: 10,
    });

    // 2. 商业化商品与 SKU（整数分：19900 分 = 199.00 元）
    const { sku } = await commerceService.createProductWithSku({
      tenantId: 1,
      productType: 'course',
      name: '企业中层沟通与管理实战课程包',
      resourceId: course.id,
      skuCode: 'SKU-MGMT-199',
      priceAmount: 19900,
      entitlementQuota: 2,
      validDays: 365,
    });

    // 3. 学员下单
    const order = await commerceService.createOrder({
      tenantId: 1,
      userId: 1001,
      items: [{ skuCode: sku.skuCode, quantity: 1 }],
    });
    expect(order.totalAmount).toBe(19900);
    expect(order.status).toBe('PENDING');

    // 4. 伪造签名必须被拒
    await expect(
      commerceService.handlePaymentCallback({
        channel: 'wechat',
        eventId: 'evt-001',
        orderNo: order.orderNo,
        channelTradeNo: 'wx-trade-001',
        amount: 19900,
        signature: 'invalid-signature-0000',
      }),
    ).rejects.toThrow('支付回调验签失败');

    // 5. 合法签名首次回调：发放权益 2 次
    const sig = commerceService.signPaymentCallback({
      channel: 'wechat',
      eventId: 'evt-001',
      orderNo: order.orderNo,
      channelTradeNo: 'wx-trade-001',
      amount: 19900,
    });
    const firstCb = await commerceService.handlePaymentCallback({
      channel: 'wechat',
      eventId: 'evt-001',
      orderNo: order.orderNo,
      channelTradeNo: 'wx-trade-001',
      amount: 19900,
      signature: sig,
    });
    expect(firstCb.idempotentReplay).toBe(false);
    expect(firstCb.order.status).toBe('PAID');
    expect(firstCb.entitlementsGranted[0]?.quota).toBe(2);

    // 6. 重复回调幂等校验：绝不重复发放权益
    const replayCb = await commerceService.handlePaymentCallback({
      channel: 'wechat',
      eventId: 'evt-001',
      orderNo: order.orderNo,
      channelTradeNo: 'wx-trade-001',
      amount: 19900,
      signature: sig,
    });
    expect(replayCb.idempotentReplay).toBe(true);
    expect(replayCb.entitlementsGranted).toHaveLength(0);

    const ents = await commerceService.listEntitlements(1, 1001);
    expect(ents[0]?.quota).toBe(2);

    // 7. 扣减权益 1 次后加入班级并完成章节学习
    const afterConsume = await commerceService.consumeEntitlement({
      tenantId: 1,
      userId: 1001,
      entitlementType: 'course_access',
      resourceId: course.id,
      amount: 1,
      sourceId: `class-join-${cls.id}`,
    });
    expect(afterConsume.quota).toBe(1);

    await lmsService.joinClass(1, cls.id, 1001);
    const rec = await lmsService.updateProgress({
      tenantId: 1,
      userId: 1001,
      courseId: course.id,
      chapterId: chapter.id,
      progress: 100,
    });
    expect(rec.status).toBe('COMPLETED');

    // 8. 参加考试通过并自动签发证书 + 证书核验
    const { exam } = await lmsService.createExam({
      tenantId: 1,
      courseId: course.id,
      name: '结业考试',
      passScore: 60,
      questions: [
        { questionId: 1, stem: '非暴力沟通的核心是观察而非评判？', correctAnswer: 'A', score: 60 },
        { questionId: 2, stem: '有效反馈应基于具体行为？', correctAnswer: 'A', score: 40 },
      ],
    });
    const submitRes = await lmsService.submitExam({
      tenantId: 1,
      userId: 1001,
      examId: exam.id,
      answers: [
        { questionId: 1, answer: 'A' },
        { questionId: 2, answer: 'A' },
      ],
    });
    expect(submitRes.passed).toBe(true);
    expect(submitRes.totalScore).toBe(100);
    expect(submitRes.certificate?.certificateNo).toMatch(/^HXXT-/);

    const verifiedCert = await lmsService.verifyCertificate(submitRes.certificate!.certificateNo);
    expect(verifiedCert.userId).toBe(1001);

    // 9. 支付对账（一致与差异）
    const today = new Date().toISOString().slice(0, 10);
    const matchedRecon = await commerceService.reconcile({
      channel: 'wechat',
      billDate: today,
      channelAmount: 19900,
    });
    expect(matchedRecon.result).toBe('MATCHED');
    expect(matchedRecon.differenceAmount).toBe(0);

    // 10. 退款并扣回权益
    const refund = await commerceService.requestRefund({
      tenantId: 1,
      userId: 1001,
      orderNo: order.orderNo,
      reason: '学员申请退课',
    });
    expect(refund.status).toBe('REFUNDED');
    const entsAfterRefund = await commerceService.listEntitlements(1, 1001);
    expect(entsAfterRefund[0]?.quota).toBe(0);
    expect(commerceRepo.ledgers.map((l) => l.sourceType)).toEqual([
      'ORDER_PAID',
      'USAGE',
      'REFUND',
    ]);
  });
});
