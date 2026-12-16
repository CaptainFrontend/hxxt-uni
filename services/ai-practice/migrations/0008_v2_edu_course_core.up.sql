-- 汇贤学堂 V2.0 AI 智能训练平台 — 课程核心数据模型与活动引擎增量迁移（正向）
-- 覆盖 TASK-301 / TASK-302 / TASK-304 / TASK-305

CREATE TABLE IF NOT EXISTS `edu_courses` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `course_code` VARCHAR(64) NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `subtitle` VARCHAR(255) NOT NULL DEFAULT '',
  `cover` VARCHAR(500) NOT NULL DEFAULT '',
  `description` TEXT NULL,
  `category` VARCHAR(100) NOT NULL DEFAULT '通用职场',
  `level` VARCHAR(32) NOT NULL DEFAULT 'standard' COMMENT 'beginner / standard / advanced / enterprise',
  `estimated_hours` DECIMAL(5,1) NOT NULL DEFAULT 6.0,
  `duration_days` INT UNSIGNED NOT NULL DEFAULT 7,
  `target_audience` VARCHAR(255) NOT NULL DEFAULT '',
  `objectives_json` JSON NOT NULL,
  `completion_rule_json` JSON NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'DRAFT' COMMENT 'DRAFT / PUBLISHED / ARCHIVED',
  `current_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `published_version_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `created_by` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_course_tenant_code` (`tenant_id`, `course_code`),
  KEY `idx_edu_course_tenant_status` (`tenant_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0 AI训练课程主表';

CREATE TABLE IF NOT EXISTS `edu_course_versions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `version_no` INT UNSIGNED NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `change_note` VARCHAR(500) NOT NULL DEFAULT '',
  `status` VARCHAR(24) NOT NULL DEFAULT 'PUBLISHED' COMMENT 'PUBLISHED / ARCHIVED',
  `snapshot_json` JSON NOT NULL COMMENT '发布时的完整模块-章节-活动不可变快照',
  `published_by` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `published_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_course_version` (`course_id`, `version_no`),
  KEY `idx_edu_course_ver_tenant` (`tenant_id`, `course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0课程不可变版本快照表';

CREATE TABLE IF NOT EXISTS `edu_course_modules` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `code` VARCHAR(64) NOT NULL DEFAULT '',
  `title` VARCHAR(160) NOT NULL,
  `description` TEXT NULL,
  `objectives_json` JSON NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_required` TINYINT NOT NULL DEFAULT 1,
  `unlock_rule_json` JSON NULL,
  `estimated_minutes` INT UNSIGNED NOT NULL DEFAULT 30,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_edu_module_course_sort` (`course_id`, `sort_order`),
  KEY `idx_edu_module_tenant` (`tenant_id`, `course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0课程模块表';

CREATE TABLE IF NOT EXISTS `edu_course_chapters` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `module_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `description` TEXT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_required` TINYINT NOT NULL DEFAULT 1,
  `estimated_minutes` INT UNSIGNED NOT NULL DEFAULT 15,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_edu_chapter_module_sort` (`module_id`, `sort_order`),
  KEY `idx_edu_chapter_course` (`course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0课程章节表';

CREATE TABLE IF NOT EXISTS `edu_course_activities` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `module_id` BIGINT UNSIGNED NOT NULL,
  `chapter_id` BIGINT UNSIGNED NOT NULL,
  `activity_type` VARCHAR(48) NOT NULL COMMENT 'video/article/quiz/interactive/game/material/assignment/assessment/ai_practice/video_practice',
  `title` VARCHAR(160) NOT NULL,
  `objective` VARCHAR(500) NOT NULL DEFAULT '',
  `config_json` JSON NOT NULL,
  `completion_rule_json` JSON NOT NULL,
  `scoring_rule_json` JSON NULL,
  `estimated_minutes` INT UNSIGNED NOT NULL DEFAULT 5,
  `is_required` TINYINT NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  `version_no` INT UNSIGNED NOT NULL DEFAULT 1,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE / DISABLED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_edu_act_chapter_sort` (`chapter_id`, `sort_order`),
  KEY `idx_edu_act_course_type` (`course_id`, `activity_type`),
  KEY `idx_edu_act_tenant` (`tenant_id`, `course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0教学活动表';

CREATE TABLE IF NOT EXISTS `edu_course_enrollments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `course_version_id` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '报名锁定的发布版本ID，保障版本调整不丢失历史记录',
  `user_id` BIGINT UNSIGNED NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ENROLLED' COMMENT 'ENROLLED / IN_PROGRESS / PAUSED / COMPLETED',
  `progress_percent` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `total_points` INT UNSIGNED NOT NULL DEFAULT 0,
  `last_activity_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `enrolled_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `paused_at` DATETIME NULL DEFAULT NULL,
  `resumed_at` DATETIME NULL DEFAULT NULL,
  `completed_at` DATETIME NULL DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_enrollment_user_course` (`tenant_id`, `user_id`, `course_id`),
  KEY `idx_edu_enrollment_course` (`course_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0学员课程报名与总进度表';

CREATE TABLE IF NOT EXISTS `edu_learning_progress` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `enrollment_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `course_version_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `activity_id` BIGINT UNSIGNED NOT NULL,
  `activity_type` VARCHAR(48) NOT NULL,
  `activity_title_snapshot` VARCHAR(160) NOT NULL DEFAULT '',
  `user_id` BIGINT UNSIGNED NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'NOT_STARTED' COMMENT 'NOT_STARTED / IN_PROGRESS / COMPLETED',
  `progress_percent` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `position_seconds` INT UNSIGNED NOT NULL DEFAULT 0,
  `spent_seconds` INT UNSIGNED NOT NULL DEFAULT 0,
  `score` DECIMAL(6,2) NULL DEFAULT NULL,
  `max_score` DECIMAL(6,2) NULL DEFAULT NULL,
  `attempts_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `state_json` JSON NULL,
  `completed_at` DATETIME NULL DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_progress_enroll_act` (`enrollment_id`, `activity_id`),
  KEY `idx_edu_progress_user_course` (`tenant_id`, `user_id`, `course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0教学活动学习进度表';

CREATE TABLE IF NOT EXISTS `edu_learning_records` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `enrollment_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `course_version_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `activity_id` BIGINT UNSIGNED NOT NULL,
  `activity_type` VARCHAR(48) NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `event_type` VARCHAR(32) NOT NULL COMMENT 'START / HEARTBEAT / PAUSE / RESUME / SUBMIT / COMPLETE / BOOKMARK',
  `payload_json` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_record_user_course` (`tenant_id`, `user_id`, `course_id`, `created_at`),
  KEY `idx_edu_record_activity` (`activity_id`, `event_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0教学活动明细行为记录表';

CREATE TABLE IF NOT EXISTS `edu_activity_bookmarks` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL,
  `activity_id` BIGINT UNSIGNED NOT NULL,
  `timestamp_seconds` INT UNSIGNED NOT NULL DEFAULT 0,
  `label` VARCHAR(120) NOT NULL,
  `note` VARCHAR(500) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_bookmark_user_act` (`tenant_id`, `user_id`, `activity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0视频/图文重点标记表';
