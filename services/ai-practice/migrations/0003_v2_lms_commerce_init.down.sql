-- 汇贤学堂 AI 对练平台 V2.0 — Phase 2 LMS 与商业化增量迁移（回滚）

DROP TABLE IF EXISTS `commerce_reconciliations`;
DROP TABLE IF EXISTS `commerce_entitlement_ledgers`;
DROP TABLE IF EXISTS `commerce_entitlements`;
DROP TABLE IF EXISTS `commerce_refunds`;
DROP TABLE IF EXISTS `commerce_payment_callbacks`;
DROP TABLE IF EXISTS `commerce_payments`;
DROP TABLE IF EXISTS `commerce_order_items`;
DROP TABLE IF EXISTS `commerce_orders`;
DROP TABLE IF EXISTS `commerce_plans`;
DROP TABLE IF EXISTS `commerce_skus`;
DROP TABLE IF EXISTS `commerce_products`;

DROP TABLE IF EXISTS `lms_certificates`;
DROP TABLE IF EXISTS `lms_exam_answers`;
DROP TABLE IF EXISTS `lms_exam_attempts`;
DROP TABLE IF EXISTS `lms_exam_questions`;
DROP TABLE IF EXISTS `lms_exams`;
DROP TABLE IF EXISTS `lms_learning_records`;
DROP TABLE IF EXISTS `lms_learning_tasks`;
DROP TABLE IF EXISTS `lms_class_members`;
DROP TABLE IF EXISTS `lms_classes`;
DROP TABLE IF EXISTS `lms_plan_courses`;
DROP TABLE IF EXISTS `lms_learning_plans`;
DROP TABLE IF EXISTS `lms_course_chapters`;
DROP TABLE IF EXISTS `lms_course_versions`;
DROP TABLE IF EXISTS `lms_courses`;
DROP TABLE IF EXISTS `lms_course_categories`;
