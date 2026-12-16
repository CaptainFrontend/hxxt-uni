-- 汇贤学堂 AI 对练平台 V2.0 — Phase 6 审计与运营统计表增量迁移（回滚）

DROP TABLE IF EXISTS `analytics_event_outbox`;
DROP TABLE IF EXISTS `analytics_daily_stats`;
DROP TABLE IF EXISTS `audit_access_logs`;
DROP TABLE IF EXISTS `audit_events`;
