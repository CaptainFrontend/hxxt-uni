-- 汇贤学堂 AI 对练平台增量初始化迁移（正向）
-- 严格遵循 PRD 第五部分，仅新增 ai_practice_* 表，不修改任何现有业务表

CREATE TABLE IF NOT EXISTS `ai_practice_course` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `title` VARCHAR(150) NOT NULL COMMENT '课程名称',
  `category_id` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '分类 ID',
  `description` TEXT NULL COMMENT '课程介绍',
  `cover` VARCHAR(500) NOT NULL DEFAULT '' COMMENT '封面',
  `difficulty` VARCHAR(20) NOT NULL DEFAULT 'beginner' COMMENT '难度',
  `objectives` JSON NULL COMMENT '训练目标',
  `duration` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '建议时长(秒/分钟按约定)',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '状态: 1上架 0下架',
  `sort` INT NOT NULL DEFAULT 0 COMMENT '排序',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `deleted_at` DATETIME NULL DEFAULT NULL COMMENT '软删除时间',
  PRIMARY KEY (`id`),
  KEY `idx_course_category_status` (`category_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI对练课程表';

CREATE TABLE IF NOT EXISTS `ai_practice_role` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `name` VARCHAR(100) NOT NULL COMMENT '角色名称',
  `avatar` VARCHAR(500) NOT NULL DEFAULT '' COMMENT '头像',
  `identity` VARCHAR(100) NOT NULL COMMENT '身份',
  `personality` TEXT NULL COMMENT '性格',
  `speaking_style` TEXT NULL COMMENT '语言风格',
  `behavior_rules` JSON NULL COMMENT '行为规则',
  `knowledge_scope` JSON NULL COMMENT '知识范围',
  `forbidden_behaviors` JSON NULL COMMENT '禁止行为',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '状态: 1启用 0停用',
  `version` INT UNSIGNED NOT NULL DEFAULT 1 COMMENT '版本',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_role_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI对练角色表';

CREATE TABLE IF NOT EXISTS `ai_practice_scenario` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `course_id` BIGINT UNSIGNED NOT NULL COMMENT '课程 ID',
  `role_id` BIGINT UNSIGNED NOT NULL COMMENT '默认角色 ID',
  `name` VARCHAR(150) NOT NULL COMMENT '场景名称',
  `description` TEXT NULL COMMENT '场景介绍',
  `background` TEXT NULL COMMENT '场景背景',
  `learner_identity` VARCHAR(100) NOT NULL DEFAULT '' COMMENT '学员身份',
  `objectives` JSON NULL COMMENT '训练目标',
  `difficulty` VARCHAR(20) NOT NULL DEFAULT 'beginner' COMMENT '难度',
  `max_turns` INT UNSIGNED NOT NULL DEFAULT 20 COMMENT '最大轮数',
  `duration` INT UNSIGNED NOT NULL DEFAULT 900 COMMENT '建议时长(秒)',
  `scoring_rules` JSON NULL COMMENT '评分规则',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '状态: 1启用 0停用',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_scenario_course_id` (`course_id`),
  KEY `idx_scenario_role_id` (`role_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI对练场景表';

CREATE TABLE IF NOT EXISTS `ai_practice_session` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `session_no` VARCHAR(64) NOT NULL COMMENT '会话编号',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户 ID(兼容 eb_user.uid)',
  `course_id` BIGINT UNSIGNED NOT NULL COMMENT '课程 ID',
  `scenario_id` BIGINT UNSIGNED NOT NULL COMMENT '场景 ID',
  `role_id` BIGINT UNSIGNED NOT NULL COMMENT '角色 ID',
  `interaction_mode` VARCHAR(20) NOT NULL DEFAULT 'text' COMMENT '交互模式: text / voice',
  `status` VARCHAR(20) NOT NULL DEFAULT 'CREATED' COMMENT '会话状态',
  `started_at` DATETIME NULL DEFAULT NULL COMMENT '开始时间',
  `finished_at` DATETIME NULL DEFAULT NULL COMMENT '结束时间',
  `duration` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '实际时长(秒)',
  `total_turns` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '消息轮数',
  `prompt_version` INT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Prompt 版本',
  `model_snapshot` JSON NULL COMMENT '模型配置快照',
  `context_summary` TEXT NULL COMMENT '上下文摘要',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_session_no` (`session_no`),
  KEY `idx_session_user_created` (`user_id`, `created_at`),
  KEY `idx_session_scenario_id` (`scenario_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI对练会话表';

CREATE TABLE IF NOT EXISTS `ai_practice_message` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `message_no` VARCHAR(64) NOT NULL COMMENT '消息编号',
  `session_id` BIGINT UNSIGNED NOT NULL COMMENT '会话 ID',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户 ID',
  `speaker` VARCHAR(20) NOT NULL COMMENT '发言方: user / assistant / system',
  `message_type` VARCHAR(20) NOT NULL DEFAULT 'text' COMMENT '消息类型: text / audio / transcript',
  `content` LONGTEXT NOT NULL COMMENT '文本内容',
  `audio_url` VARCHAR(500) NULL DEFAULT NULL COMMENT '音频地址',
  `audio_duration` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '音频时长(秒)',
  `sequence` INT UNSIGNED NOT NULL COMMENT '消息序号',
  `provider` VARCHAR(50) NOT NULL DEFAULT '' COMMENT '模型供应商',
  `model` VARCHAR(100) NOT NULL DEFAULT '' COMMENT '模型标识',
  `input_tokens` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '输入 Token',
  `output_tokens` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '输出 Token',
  `trace_id` VARCHAR(100) NOT NULL DEFAULT '' COMMENT '调用追踪 ID',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_message_no` (`message_no`),
  UNIQUE KEY `uniq_session_sequence` (`session_id`, `sequence`),
  KEY `idx_message_session_id` (`session_id`),
  KEY `idx_message_user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI对练消息表';

CREATE TABLE IF NOT EXISTS `ai_practice_evaluation` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `session_id` BIGINT UNSIGNED NOT NULL COMMENT '会话 ID',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户 ID',
  `total_score` DECIMAL(5,2) NOT NULL DEFAULT 0.00 COMMENT '综合得分',
  `grade` VARCHAR(20) NOT NULL DEFAULT '' COMMENT '等级',
  `summary` TEXT NULL COMMENT '总结',
  `strengths` JSON NULL COMMENT '优点',
  `weaknesses` JSON NULL COMMENT '问题',
  `suggestions` JSON NULL COMMENT '建议',
  `next_training` JSON NULL COMMENT '推荐训练',
  `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING' COMMENT '评分状态',
  `model` VARCHAR(100) NOT NULL DEFAULT '' COMMENT '评分模型',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_evaluation_session_id` (`session_id`),
  KEY `idx_evaluation_user_created` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI对练评分主表';

CREATE TABLE IF NOT EXISTS `ai_practice_score_detail` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `evaluation_id` BIGINT UNSIGNED NOT NULL COMMENT '评分报告 ID',
  `dimension_code` VARCHAR(50) NOT NULL COMMENT '维度编码',
  `dimension_name` VARCHAR(100) NOT NULL COMMENT '维度名称',
  `score` DECIMAL(5,2) NOT NULL DEFAULT 0.00 COMMENT '得分',
  `weight` DECIMAL(5,2) NOT NULL DEFAULT 0.00 COMMENT '权重',
  `reason` TEXT NULL COMMENT '评价理由',
  `evidence` JSON NULL COMMENT '对话证据',
  `strengths` JSON NULL COMMENT '优点',
  `weaknesses` JSON NULL COMMENT '不足',
  `suggestions` JSON NULL COMMENT '改进建议',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  KEY `idx_score_detail_evaluation_id` (`evaluation_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI对练评分明细表';

CREATE TABLE IF NOT EXISTS `ai_practice_prompt` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `name` VARCHAR(100) NOT NULL COMMENT 'Prompt 名称',
  `type` VARCHAR(30) NOT NULL COMMENT '类型: role / scoring / report',
  `content` LONGTEXT NOT NULL COMMENT 'Prompt 内容',
  `version` INT UNSIGNED NOT NULL DEFAULT 1 COMMENT '版本',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '状态: 1启用 0停用',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_prompt_type_status` (`type`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI对练Prompt模板表';

CREATE TABLE IF NOT EXISTS `ai_practice_model_config` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `provider` VARCHAR(50) NOT NULL COMMENT '供应商',
  `model` VARCHAR(100) NOT NULL COMMENT '模型标识',
  `model_type` VARCHAR(30) NOT NULL COMMENT '类型: llm / stt / tts / realtime',
  `config` JSON NULL COMMENT '非敏感配置(严禁存API Key)',
  `enabled` TINYINT NOT NULL DEFAULT 1 COMMENT '是否启用',
  `priority` INT NOT NULL DEFAULT 0 COMMENT '优先级',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_model_config_type_enabled` (`model_type`, `enabled`, `priority`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI模型配置表';

CREATE TABLE IF NOT EXISTS `ai_practice_usage` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `session_id` BIGINT UNSIGNED NOT NULL COMMENT '会话 ID',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户 ID',
  `provider` VARCHAR(50) NOT NULL COMMENT '供应商',
  `model` VARCHAR(100) NOT NULL COMMENT '模型',
  `usage_type` VARCHAR(30) NOT NULL COMMENT '类型: llm / stt / tts / realtime',
  `input_units` DECIMAL(12,4) NOT NULL DEFAULT 0.0000 COMMENT '输入用量',
  `output_units` DECIMAL(12,4) NOT NULL DEFAULT 0.0000 COMMENT '输出用量',
  `cost` DECIMAL(12,6) NOT NULL DEFAULT 0.000000 COMMENT '估算费用',
  `currency` VARCHAR(10) NOT NULL DEFAULT 'CNY' COMMENT '币种',
  `request_id` VARCHAR(100) NOT NULL DEFAULT '' COMMENT '请求编号',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  KEY `idx_usage_session_id` (`session_id`),
  KEY `idx_usage_user_created` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI模型用量与成本表';
