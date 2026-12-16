-- 汇贤学堂 AI 对练平台 V2.0 — Phase 1 统一用户中心 IAM 增量迁移（回滚）
-- 逆序清理 iam_* 表，绝不影响 eb_* 与 ai_practice_* 表

DROP TABLE IF EXISTS `iam_operation_logs`;
DROP TABLE IF EXISTS `iam_login_logs`;
DROP TABLE IF EXISTS `iam_data_scopes`;
DROP TABLE IF EXISTS `iam_user_roles`;
DROP TABLE IF EXISTS `iam_role_permissions`;
DROP TABLE IF EXISTS `iam_permissions`;
DROP TABLE IF EXISTS `iam_roles`;
DROP TABLE IF EXISTS `iam_memberships`;
DROP TABLE IF EXISTS `iam_organizations`;
DROP TABLE IF EXISTS `iam_user_identities`;
DROP TABLE IF EXISTS `iam_user_credentials`;
DROP TABLE IF EXISTS `iam_users`;
DROP TABLE IF EXISTS `iam_tenants`;
