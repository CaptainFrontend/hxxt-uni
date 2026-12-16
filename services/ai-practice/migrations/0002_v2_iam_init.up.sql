-- 汇贤学堂 AI 对练平台 V2.0 — Phase 1 统一用户中心 IAM 增量迁移（正向）
-- 严格遵守不修改现有 eb_* 原表的原则，全部新增 iam_* 表，统一 utf8mb4 与 UTC 时间

CREATE TABLE IF NOT EXISTS `iam_tenants` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '租户主键',
  `name` VARCHAR(120) NOT NULL COMMENT '租户名称',
  `code` VARCHAR(64) NOT NULL COMMENT '租户唯一编码',
  `tenant_type` VARCHAR(20) NOT NULL DEFAULT 'enterprise' COMMENT 'personal / enterprise',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '1启用 0停用',
  `plan_id` BIGINT UNSIGNED NULL DEFAULT NULL COMMENT '套餐ID',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_iam_tenant_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM租户表';

CREATE TABLE IF NOT EXISTS `iam_users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '统一用户ID',
  `username` VARCHAR(100) NOT NULL COMMENT '登录账号/手机号',
  `nickname` VARCHAR(100) NOT NULL DEFAULT '' COMMENT '昵称',
  `avatar` VARCHAR(500) NOT NULL DEFAULT '' COMMENT '头像',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '1正常 0禁用',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_iam_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM统一用户表';

CREATE TABLE IF NOT EXISTS `iam_user_credentials` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `credential_type` VARCHAR(32) NOT NULL DEFAULT 'password' COMMENT 'password / api_key',
  `credential_hash` VARCHAR(255) NOT NULL COMMENT '安全哈希(scrypt)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_iam_user_cred` (`user_id`, `credential_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM用户凭证表';

CREATE TABLE IF NOT EXISTS `iam_user_identities` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `provider` VARCHAR(40) NOT NULL COMMENT 'legacy_eb / wechat / phone / sso',
  `provider_uid` VARCHAR(128) NOT NULL COMMENT '第三方或老系统UID',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_iam_provider_uid` (`provider`, `provider_uid`),
  KEY `idx_iam_identity_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM外部与老系统身份映射表';

CREATE TABLE IF NOT EXISTS `iam_organizations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `parent_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `name` VARCHAR(120) NOT NULL,
  `org_type` VARCHAR(32) NOT NULL DEFAULT 'department' COMMENT 'company / department / team',
  `status` TINYINT NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_iam_org_tenant_parent` (`tenant_id`, `parent_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM组织架构表';

CREATE TABLE IF NOT EXISTS `iam_memberships` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `org_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '1在职/有效 0离职/禁用',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_iam_member_tenant_user` (`tenant_id`, `user_id`),
  KEY `idx_iam_member_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM租户成员关系表';

CREATE TABLE IF NOT EXISTS `iam_roles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '0表示平台级内置角色',
  `code` VARCHAR(64) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `scope` VARCHAR(32) NOT NULL DEFAULT 'tenant' COMMENT 'platform / tenant / org',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_iam_role_tenant_code` (`tenant_id`, `code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM角色表';

CREATE TABLE IF NOT EXISTS `iam_permissions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(100) NOT NULL COMMENT '权限唯一码如 iam:user:read',
  `resource` VARCHAR(64) NOT NULL,
  `action` VARCHAR(32) NOT NULL,
  `description` VARCHAR(200) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_iam_perm_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM权限点表';

CREATE TABLE IF NOT EXISTS `iam_role_permissions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `role_id` BIGINT UNSIGNED NOT NULL,
  `permission_id` BIGINT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_iam_role_perm` (`role_id`, `permission_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM角色权限关联表';

CREATE TABLE IF NOT EXISTS `iam_user_roles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `role_id` BIGINT UNSIGNED NOT NULL,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `org_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_iam_user_role_scope` (`user_id`, `role_id`, `tenant_id`, `org_id`),
  KEY `idx_iam_user_role_tenant` (`tenant_id`, `user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM用户角色授权表';

CREATE TABLE IF NOT EXISTS `iam_data_scopes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `role_id` BIGINT UNSIGNED NOT NULL,
  `resource_type` VARCHAR(64) NOT NULL COMMENT 'practice / lms / user / order',
  `scope_rule` VARCHAR(32) NOT NULL DEFAULT 'SELF' COMMENT 'ALL / TENANT / ORG / SELF',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_iam_data_scope` (`role_id`, `resource_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM数据范围规则表';

CREATE TABLE IF NOT EXISTS `iam_login_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `username` VARCHAR(100) NOT NULL DEFAULT '',
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `ip` VARCHAR(64) NOT NULL DEFAULT '',
  `device` VARCHAR(120) NOT NULL DEFAULT '',
  `result` VARCHAR(20) NOT NULL COMMENT 'SUCCESS / FAILED',
  `reason` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_iam_login_user_time` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM登录审计日志';

CREATE TABLE IF NOT EXISTS `iam_operation_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `user_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `action` VARCHAR(64) NOT NULL,
  `resource` VARCHAR(120) NOT NULL,
  `detail` JSON NULL,
  `trace_id` VARCHAR(100) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_iam_op_tenant_time` (`tenant_id`, `created_at`),
  KEY `idx_iam_op_user_time` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='IAM操作审计日志';

-- 初始化默认个人/公共租户与内置角色、基础权限
INSERT IGNORE INTO `iam_tenants` (`id`, `name`, `code`, `tenant_type`, `status`)
VALUES (1, '汇贤学堂默认空间', 'default', 'personal', 1);

INSERT IGNORE INTO `iam_roles` (`id`, `tenant_id`, `code`, `name`, `scope`) VALUES
  (1, 0, 'platform_super_admin', '平台超级管理员', 'platform'),
  (2, 0, 'tenant_admin', '企业管理员', 'tenant'),
  (3, 0, 'training_admin', '培训管理员', 'tenant'),
  (4, 0, 'teacher', '讲师', 'org'),
  (5, 0, 'learner', '学员', 'org');

INSERT IGNORE INTO `iam_permissions` (`id`, `code`, `resource`, `action`, `description`) VALUES
  (1, 'iam:tenant:manage', 'tenant', 'manage', '管理租户'),
  (2, 'iam:org:manage', 'org', 'manage', '管理组织架构'),
  (3, 'iam:role:manage', 'role', 'manage', '管理角色与权限'),
  (4, 'iam:user:manage', 'user', 'manage', '管理成员与角色分配'),
  (5, 'iam:audit:read', 'audit', 'read', '查看登录与操作审计日志'),
  (6, 'practice:session:use', 'practice', 'use', '参与AI对练与查看个人报告');

-- 平台超管与企业管理员授予管理权限，学员授予基础对练权限
INSERT IGNORE INTO `iam_role_permissions` (`role_id`, `permission_id`) VALUES
  (1, 1), (1, 2), (1, 3), (1, 4), (1, 5), (1, 6),
  (2, 2), (2, 3), (2, 4), (2, 5), (2, 6),
  (3, 2), (3, 4), (3, 6),
  (4, 6),
  (5, 6);

INSERT IGNORE INTO `iam_data_scopes` (`role_id`, `resource_type`, `scope_rule`) VALUES
  (1, 'practice', 'ALL'),
  (2, 'practice', 'TENANT'),
  (3, 'practice', 'TENANT'),
  (4, 'practice', 'ORG'),
  (5, 'practice', 'SELF');
