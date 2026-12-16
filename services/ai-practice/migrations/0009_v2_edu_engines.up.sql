-- 汇贤学堂 V2.0 AI 智能训练平台 — 互动练习、游戏化、素材作业、测评与个人成果档案增量迁移（正向）
-- 覆盖 TASK-306 ~ TASK-310

CREATE TABLE IF NOT EXISTS `edu_question_banks` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `name` VARCHAR(160) NOT NULL,
  `description` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_qbank_tenant` (`tenant_id`, `course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0题库表';

CREATE TABLE IF NOT EXISTS `edu_questions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `bank_id` BIGINT UNSIGNED NOT NULL,
  `question_type` VARCHAR(32) NOT NULL COMMENT 'single_choice/multiple_choice/true_false/fill_blank/drag_sort/matching/text_rewrite',
  `stem` TEXT NOT NULL,
  `options_json` JSON NOT NULL,
  `answer_json` JSON NOT NULL,
  `explanation` TEXT NULL,
  `dimension_code` VARCHAR(48) NOT NULL DEFAULT 'logic',
  `difficulty` VARCHAR(24) NOT NULL DEFAULT 'standard',
  `score` DECIMAL(6,2) NOT NULL DEFAULT 10.00,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_q_bank` (`bank_id`, `question_type`),
  KEY `idx_edu_q_tenant` (`tenant_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0互动与测评题目表';

CREATE TABLE IF NOT EXISTS `edu_exercise_attempts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `activity_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `question_id` BIGINT UNSIGNED NOT NULL,
  `question_type` VARCHAR(32) NOT NULL,
  `user_answer_json` JSON NOT NULL,
  `is_correct` TINYINT NOT NULL DEFAULT 0,
  `score` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `max_score` DECIMAL(6,2) NOT NULL DEFAULT 10.00,
  `feedback` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_ex_user_course` (`tenant_id`, `user_id`, `course_id`),
  KEY `idx_edu_ex_wrong` (`tenant_id`, `user_id`, `is_correct`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0互动练习作答与错题记录表';

CREATE TABLE IF NOT EXISTS `edu_game_configs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `game_code` VARCHAR(64) NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `description` TEXT NULL,
  `level_no` INT UNSIGNED NOT NULL DEFAULT 1,
  `config_json` JSON NOT NULL,
  `pass_score` INT UNSIGNED NOT NULL DEFAULT 60,
  `points_reward` INT UNSIGNED NOT NULL DEFAULT 50,
  `badge_code` VARCHAR(64) NULL DEFAULT NULL,
  `hints_json` JSON NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_game_tenant_code` (`tenant_id`, `course_id`, `game_code`, `level_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0游戏化训练关卡配置表';

CREATE TABLE IF NOT EXISTS `edu_game_records` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `activity_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `game_code` VARCHAR(64) NOT NULL,
  `level_no` INT UNSIGNED NOT NULL DEFAULT 1,
  `score` INT UNSIGNED NOT NULL DEFAULT 0,
  `max_score` INT UNSIGNED NOT NULL DEFAULT 100,
  `passed` TINYINT NOT NULL DEFAULT 0,
  `points_earned` INT UNSIGNED NOT NULL DEFAULT 0,
  `hints_used` INT UNSIGNED NOT NULL DEFAULT 0,
  `spent_seconds` INT UNSIGNED NOT NULL DEFAULT 0,
  `detail_json` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_game_rec_user` (`tenant_id`, `user_id`, `course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0游戏闯关记录表';

CREATE TABLE IF NOT EXISTS `edu_user_points_ledger` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `source_type` VARCHAR(48) NOT NULL,
  `source_id` VARCHAR(64) NOT NULL DEFAULT '',
  `points` INT NOT NULL DEFAULT 0,
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_points_user` (`tenant_id`, `user_id`, `course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0训练营学习积分流水表';

CREATE TABLE IF NOT EXISTS `edu_badges` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `badge_code` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `description` VARCHAR(500) NOT NULL DEFAULT '',
  `icon` VARCHAR(255) NOT NULL DEFAULT '',
  `rule_json` JSON NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_badge_code` (`tenant_id`, `badge_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0游戏徽章定义表';

CREATE TABLE IF NOT EXISTS `edu_user_badges` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `badge_code` VARCHAR(64) NOT NULL,
  `awarded_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_user_badge` (`tenant_id`, `user_id`, `course_id`, `badge_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0学员获得徽章表';

CREATE TABLE IF NOT EXISTS `edu_materials` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `title` VARCHAR(160) NOT NULL,
  `file_type` VARCHAR(24) NOT NULL COMMENT 'video/audio/image/pdf/ppt/doc',
  `file_url` VARCHAR(500) NOT NULL,
  `preview_url` VARCHAR(500) NOT NULL DEFAULT '',
  `allow_download` TINYINT NOT NULL DEFAULT 1,
  `allow_online_edit` TINYINT NOT NULL DEFAULT 0,
  `portfolio_section` VARCHAR(64) NULL DEFAULT NULL,
  `content_template_json` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_material_course` (`tenant_id`, `course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0学习素材库表';

CREATE TABLE IF NOT EXISTS `edu_material_access_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `material_id` BIGINT UNSIGNED NOT NULL,
  `action` VARCHAR(24) NOT NULL COMMENT 'PREVIEW / DOWNLOAD / SAVE_DRAFT',
  `allowed` TINYINT NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_mat_log` (`tenant_id`, `material_id`, `user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0素材访问与下载权限审计表';

CREATE TABLE IF NOT EXISTS `edu_assignments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `activity_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `title` VARCHAR(160) NOT NULL,
  `assignment_type` VARCHAR(24) NOT NULL DEFAULT 'text' COMMENT 'text/file/voice/mixed',
  `prompt` TEXT NOT NULL,
  `rubric_json` JSON NOT NULL,
  `portfolio_section` VARCHAR(64) NULL DEFAULT NULL,
  `max_score` INT UNSIGNED NOT NULL DEFAULT 100,
  `pass_score` INT UNSIGNED NOT NULL DEFAULT 60,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_assign_course` (`tenant_id`, `course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0学习作业定义表';

CREATE TABLE IF NOT EXISTS `edu_assignment_submissions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `assignment_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `activity_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `submission_type` VARCHAR(24) NOT NULL DEFAULT 'text',
  `text_content` TEXT NULL,
  `file_url` VARCHAR(500) NOT NULL DEFAULT '',
  `voice_url` VARCHAR(500) NOT NULL DEFAULT '',
  `voice_transcript` TEXT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'SUBMITTED' COMMENT 'SUBMITTED / GRADED',
  `score` DECIMAL(6,2) NULL DEFAULT NULL,
  `feedback` TEXT NULL,
  `graded_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `graded_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_sub_user` (`tenant_id`, `user_id`, `assignment_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0学员作业提交与批改表';

CREATE TABLE IF NOT EXISTS `edu_assessments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `stage` VARCHAR(32) NOT NULL COMMENT 'entry_diagnostic/chapter_quiz/stage_exam/final_exam',
  `title` VARCHAR(160) NOT NULL,
  `description` TEXT NULL,
  `question_ids_json` JSON NOT NULL,
  `scoring_rule_json` JSON NOT NULL,
  `pass_score` INT UNSIGNED NOT NULL DEFAULT 60,
  `time_limit_seconds` INT UNSIGNED NOT NULL DEFAULT 1800,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_assess_course_stage` (`tenant_id`, `course_id`, `stage`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0多阶段测评试卷表';

CREATE TABLE IF NOT EXISTS `edu_assessment_attempts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `assessment_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `stage` VARCHAR(32) NOT NULL,
  `answers_json` JSON NOT NULL,
  `total_score` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `max_score` DECIMAL(6,2) NOT NULL DEFAULT 100.00,
  `passed` TINYINT NOT NULL DEFAULT 0,
  `dimension_scores_json` JSON NOT NULL,
  `report_json` JSON NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_edu_assess_att_user` (`tenant_id`, `user_id`, `course_id`, `stage`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0测评作答与报告记录表';

CREATE TABLE IF NOT EXISTS `edu_learning_portfolios` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `section_key` VARCHAR(64) NOT NULL COMMENT 'job_profile/work_goals/work_achievements/data_evidence/problem_analysis/improvement_plan/report_outline/training_results',
  `title` VARCHAR(160) NOT NULL,
  `content_json` JSON NOT NULL,
  `source_activity_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `current_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `ai_authorized` TINYINT NOT NULL DEFAULT 0,
  `authorized_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_portfolio_user_sec` (`tenant_id`, `user_id`, `course_id`, `section_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0个人学习成果档案表(Learning Portfolio)';

CREATE TABLE IF NOT EXISTS `edu_portfolio_versions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `portfolio_id` BIGINT UNSIGNED NOT NULL,
  `version_no` INT UNSIGNED NOT NULL,
  `content_json` JSON NOT NULL,
  `source_activity_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `change_note` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_portfolio_ver` (`portfolio_id`, `version_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0个人学习成果档案版本表';

CREATE TABLE IF NOT EXISTS `edu_portfolio_consents` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 1,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `course_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `scope` VARCHAR(64) NOT NULL COMMENT 'portfolio_ai_context/audio_recording/video_recording',
  `granted` TINYINT NOT NULL DEFAULT 0,
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_edu_consent_user_scope` (`tenant_id`, `user_id`, `course_id`, `scope`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0学员内容与音视频授权记录表';
