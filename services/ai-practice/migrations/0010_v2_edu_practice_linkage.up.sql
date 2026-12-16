-- 汇贤学堂 V2.0 AI 智能训练平台 — AI 角色管理、课程对练联动与七维能力成长档案增量迁移（正向）
-- 覆盖 TASK-311 ~ TASK-314

CREATE TABLE IF NOT EXISTS `edu_ai_role_profiles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `role_code` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `scene_code` VARCHAR(64) NOT NULL DEFAULT 'SC-REPORT-001',
  `avatar_id` VARCHAR(64) NOT NULL DEFAULT 'avatar_leader_male_01',
  `voice_id` VARCHAR(64) NOT NULL DEFAULT 'longxiaochun',
  `difficulty` VARCHAR(24) NOT NULL DEFAULT 'intermediate' COMMENT 'beginner/intermediate/advanced',
  `follow_up_strategy_json` JSON NOT NULL,
  `persona_prompt` TEXT NULL,
  `version_no` INT UNSIGNED NOT NULL DEFAULT 1,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_ai_role_code` (`tenant_id`, `role_code`),
  KEY `idx_edu_ai_role_scene` (`scene_code`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0 AI领导角色与场景版本配置表';

CREATE TABLE IF NOT EXISTS `edu_practice_links` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `activity_id` BIGINT UNSIGNED NOT NULL,
  `practice_mode` VARCHAR(24) NOT NULL DEFAULT 'video' COMMENT 'text/voice/video',
  `session_id` VARCHAR(64) NOT NULL,
  `scene_code` VARCHAR(64) NOT NULL DEFAULT 'SC-REPORT-001',
  `role_code` VARCHAR(64) NOT NULL DEFAULT 'direct_manager',
  `difficulty` VARCHAR(24) NOT NULL DEFAULT 'intermediate',
  `injected_portfolio_json` JSON NOT NULL,
  `recording_authorized` TINYINT NOT NULL DEFAULT 0,
  `media_deleted_at` DATETIME NULL DEFAULT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE/COMPLETED/CANCELLED',
  `total_score` DECIMAL(6,2) NULL DEFAULT NULL,
  `report_json` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_link_session` (`session_id`),
  KEY `idx_edu_link_user_course` (`tenant_id`, `user_id`, `course_id`, `activity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0课程活动与AI对练联动记录表';

CREATE TABLE IF NOT EXISTS `edu_ability_snapshots` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `source_type` VARCHAR(32) NOT NULL COMMENT 'entry_diagnostic/stage_exam/ai_practice/video_practice/final_exam',
  `source_ref` VARCHAR(64) NOT NULL DEFAULT '',
  `total_score` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `ability_level` VARCHAR(32) NOT NULL DEFAULT '发展中',
  `dimensions_json` JSON NOT NULL COMMENT '述职七维评分：汇报逻辑15/工作成果20/数据支撑15/问题分析15/现场应答15/表达沟通10/规划能力10',
  `evidence_json` JSON NOT NULL,
  `weaknesses_json` JSON NOT NULL,
  `recommendations_json` JSON NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_ability_user_course` (`tenant_id`, `user_id`, `course_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0学员七维能力成长快照表';

-- 预置首期 3 类 AI 领导角色（直属领导、部门负责人、评审领导小组）
INSERT IGNORE INTO `edu_ai_role_profiles` (
  `tenant_id`, `role_code`, `name`, `scene_code`, `avatar_id`, `voice_id`, `difficulty`,
  `follow_up_strategy_json`, `persona_prompt`, `version_no`, `status`
) VALUES
(
  1, 'direct_manager', '直属领导', 'SC-REPORT-001', 'avatar_leader_male_01', 'longxiaochun', 'beginner',
  JSON_OBJECT('intensity', 'gentle', 'max_followups_per_topic', 2, 'focus', JSON_ARRAY('工作执行', '目标完成情况', '实际贡献')),
  '你是学员的直属领导，风格温和务实、善意引导，重点核实日常执行、目标达成和个人实际贡献。',
  1, 'ACTIVE'
),
(
  1, 'dept_head', '部门负责人', 'SC-REPORT-001', 'avatar_leader_female_01', 'longxiaoxia', 'intermediate',
  JSON_OBJECT('intensity', 'result_oriented', 'max_followups_per_topic', 3, 'focus', JSON_ARRAY('业务成果', '数据指标', '资源利用', '团队协作')),
  '你是部门负责人，结果导向，发现模糊表达立即追问数据依据、基线对比与个人关键贡献。',
  1, 'ACTIVE'
),
(
  1, 'review_panel', '评审领导小组', 'SC-REPORT-001', 'avatar_panel_chair_01', 'longcheng', 'advanced',
  JSON_OBJECT('intensity', 'high_pressure', 'max_followups_per_topic', 4, 'focus', JSON_ARRAY('战略价值', '管理能力', '个人贡献', '问题根因', '未来规划')),
  '你是企业述职评审领导小组组长，严谨犀利，围绕战略价值、目标差距、风险与资源约束进行连续压力追问。',
  1, 'ACTIVE'
);
