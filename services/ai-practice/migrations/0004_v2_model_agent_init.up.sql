-- 汇贤学堂 AI 对练平台 V2.0 — Phase 3 模型平台与多 Agent 增量迁移（正向）
-- 严禁在 endpoint_ref 或 config_json 中明文保存 API Key

-- ==================== 模型平台表（12 张表） ====================

CREATE TABLE IF NOT EXISTS `model_providers` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(64) NOT NULL,
  `provider_type` VARCHAR(24) NOT NULL COMMENT 'private / cloud',
  `endpoint_ref` VARCHAR(128) NOT NULL DEFAULT '' COMMENT '环境变量名或安全配置引用，严禁明文密钥',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '1启用 0停用',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_model_provider_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模型供应商表';

CREATE TABLE IF NOT EXISTS `model_registry` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `model_code` VARCHAR(100) NOT NULL,
  `model_type` VARCHAR(24) NOT NULL COMMENT 'llm / asr / tts / embedding',
  `provider_id` BIGINT UNSIGNED NOT NULL,
  `capabilities` JSON NULL,
  `status` TINYINT NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_model_code` (`model_code`),
  KEY `idx_model_reg_provider` (`provider_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模型注册表';

CREATE TABLE IF NOT EXISTS `model_versions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `model_id` BIGINT UNSIGNED NOT NULL,
  `version` VARCHAR(64) NOT NULL,
  `artifact_uri` VARCHAR(255) NOT NULL DEFAULT '',
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' COMMENT 'DRAFT / ACTIVE / DEPRECATED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_model_ver` (`model_id`, `version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模型版本表';

CREATE TABLE IF NOT EXISTS `model_routes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `task_type` VARCHAR(32) NOT NULL COMMENT 'chat / score / summary / asr / tts',
  `data_level` VARCHAR(24) NOT NULL COMMENT 'public / internal / sensitive',
  `model_id` BIGINT UNSIGNED NOT NULL,
  `priority` INT NOT NULL DEFAULT 100 COMMENT '数值越小优先级越高',
  `fallback_policy` VARCHAR(32) NOT NULL DEFAULT 'ALLOW_CLOUD' COMMENT 'PRIVATE_ONLY / ALLOW_CLOUD / NONE',
  `enabled` TINYINT NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_model_route_lookup` (`task_type`, `data_level`, `enabled`, `priority`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模型路由规则表';

CREATE TABLE IF NOT EXISTS `model_deployments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `model_version_id` BIGINT UNSIGNED NOT NULL,
  `environment` VARCHAR(32) NOT NULL DEFAULT 'local' COMMENT 'local / staging / prod',
  `replicas` INT UNSIGNED NOT NULL DEFAULT 1,
  `status` VARCHAR(24) NOT NULL DEFAULT 'RUNNING',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_model_deploy_ver` (`model_version_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模型部署实例表';

CREATE TABLE IF NOT EXISTS `model_requests` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `trace_id` VARCHAR(100) NOT NULL,
  `task_type` VARCHAR(32) NOT NULL,
  `data_level` VARCHAR(24) NOT NULL,
  `model_id` BIGINT UNSIGNED NOT NULL,
  `latency_ms` INT UNSIGNED NOT NULL DEFAULT 0,
  `status` VARCHAR(24) NOT NULL COMMENT 'SUCCEEDED / FAILED / BLOCKED',
  `error_code` VARCHAR(64) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_model_req_tenant_trace` (`tenant_id`, `trace_id`),
  KEY `idx_model_req_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模型推理请求审计表';

CREATE TABLE IF NOT EXISTS `model_usage_records` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `request_id` BIGINT UNSIGNED NOT NULL,
  `input_units` INT UNSIGNED NOT NULL DEFAULT 0,
  `output_units` INT UNSIGNED NOT NULL DEFAULT 0,
  `cost_amount` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '成本(最小计量单位:微元/0.0001分)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_model_usage_req` (`request_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模型用量与成本记录表';

CREATE TABLE IF NOT EXISTS `model_datasets` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(128) NOT NULL,
  `dataset_type` VARCHAR(32) NOT NULL COMMENT 'sft / preference / eval / asr / tts',
  `version` VARCHAR(32) NOT NULL DEFAULT 'v1',
  `storage_uri` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_model_dataset_ver` (`name`, `version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模型训练与评测数据集表';

CREATE TABLE IF NOT EXISTS `model_dataset_samples` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `dataset_id` BIGINT UNSIGNED NOT NULL,
  `sample_ref` VARCHAR(255) NOT NULL,
  `quality_status` VARCHAR(24) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING / APPROVED / REJECTED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_model_sample_ds` (`dataset_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='数据集样本表';

CREATE TABLE IF NOT EXISTS `model_training_jobs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `dataset_id` BIGINT UNSIGNED NOT NULL,
  `base_model_id` BIGINT UNSIGNED NOT NULL,
  `config_json` JSON NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'QUEUED' COMMENT 'QUEUED / RUNNING / SUCCEEDED / FAILED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模型微调训练任务表';

CREATE TABLE IF NOT EXISTS `model_evaluation_jobs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `model_version_id` BIGINT UNSIGNED NOT NULL,
  `benchmark_id` VARCHAR(64) NOT NULL,
  `result_json` JSON NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模型评测任务表';

CREATE TABLE IF NOT EXISTS `model_release_records` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `model_version_id` BIGINT UNSIGNED NOT NULL,
  `environment` VARCHAR(32) NOT NULL DEFAULT 'prod',
  `rollout_percent` TINYINT UNSIGNED NOT NULL DEFAULT 100,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE / ROLLED_BACK',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模型灰度发布与回滚记录表';

-- ==================== 多 Agent 协作平台表（11 张表） ====================

CREATE TABLE IF NOT EXISTS `agent_definitions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE / DISABLED',
  `config_json` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_agent_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Agent定义注册表';

CREATE TABLE IF NOT EXISTS `agent_capabilities` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `agent_id` BIGINT UNSIGNED NOT NULL,
  `capability` VARCHAR(64) NOT NULL,
  `input_schema` JSON NULL,
  `output_schema` JSON NULL,
  PRIMARY KEY (`id`),
  KEY `idx_agent_cap_agent` (`agent_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Agent能力与Schema表';

CREATE TABLE IF NOT EXISTS `agent_workflows` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(128) NOT NULL,
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `definition_json` JSON NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_agent_wf_ver` (`name`, `version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Agent DAG工作流定义表';

CREATE TABLE IF NOT EXISTS `agent_workflow_nodes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `workflow_id` BIGINT UNSIGNED NOT NULL,
  `node_key` VARCHAR(64) NOT NULL,
  `node_type` VARCHAR(32) NOT NULL COMMENT 'agent / tool / approval / condition',
  `config_json` JSON NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_agent_wf_node` (`workflow_id`, `node_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Agent工作流节点表';

CREATE TABLE IF NOT EXISTS `agent_tasks` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `workflow_id` BIGINT UNSIGNED NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'RUNNING' COMMENT 'RUNNING / WAITING_APPROVAL / SUCCEEDED / FAILED / REJECTED',
  `trace_id` VARCHAR(100) NOT NULL,
  `input_json` JSON NULL,
  `output_json` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_agent_task_tenant` (`tenant_id`, `user_id`),
  KEY `idx_agent_task_trace` (`trace_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Agent任务执行主表';

CREATE TABLE IF NOT EXISTS `agent_task_steps` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `task_id` BIGINT UNSIGNED NOT NULL,
  `agent_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `node_key` VARCHAR(64) NOT NULL DEFAULT '',
  `step_no` INT UNSIGNED NOT NULL,
  `status` VARCHAR(24) NOT NULL COMMENT 'RUNNING / SUCCEEDED / FAILED / WAITING_APPROVAL',
  `input_json` JSON NULL,
  `output_json` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_agent_step_task` (`task_id`, `step_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Agent任务步骤轨迹表';

CREATE TABLE IF NOT EXISTS `agent_tool_definitions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tool_code` VARCHAR(64) NOT NULL,
  `name` VARCHAR(120) NOT NULL DEFAULT '',
  `input_schema` JSON NULL,
  `permission_scope` VARCHAR(128) NOT NULL COMMENT '所需权限码，如 practice:session:use 或 agent:tool:admin',
  `status` TINYINT NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_agent_tool_code` (`tool_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Agent工具注册与权限表';

CREATE TABLE IF NOT EXISTS `agent_tool_calls` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `task_id` BIGINT UNSIGNED NOT NULL,
  `tool_id` BIGINT UNSIGNED NOT NULL,
  `arguments` JSON NULL,
  `result` JSON NULL,
  `status` VARCHAR(24) NOT NULL COMMENT 'SUCCEEDED / DENIED / FAILED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_agent_tool_call_task` (`task_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Agent工具调用审计表';

CREATE TABLE IF NOT EXISTS `agent_memory_records` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `memory_type` VARCHAR(32) NOT NULL COMMENT 'short_term / episodic / profile',
  `content_ref` TEXT NOT NULL,
  `expires_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_agent_mem_tenant_user` (`tenant_id`, `user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Agent受控记忆表';

CREATE TABLE IF NOT EXISTS `agent_approvals` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `task_id` BIGINT UNSIGNED NOT NULL,
  `node_key` VARCHAR(64) NOT NULL DEFAULT '',
  `approval_type` VARCHAR(32) NOT NULL DEFAULT 'HUMAN_REVIEW',
  `status` VARCHAR(24) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING / APPROVED / REJECTED',
  `approver_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `comment` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_agent_approval_task` (`task_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Agent人工审批门禁表';

CREATE TABLE IF NOT EXISTS `agent_prompt_versions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `agent_id` BIGINT UNSIGNED NOT NULL,
  `version` INT UNSIGNED NOT NULL,
  `prompt_content` LONGTEXT NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' COMMENT 'DRAFT / ACTIVE / ARCHIVED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_agent_prompt_ver` (`agent_id`, `version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Agent提示词版本表';

-- ==================== 默认种子数据（幂等写入） ====================

INSERT IGNORE INTO `model_providers` (`id`, `code`, `provider_type`, `endpoint_ref`, `status`) VALUES
  (1, 'private-vllm', 'private', 'PRIVATE_LLM_BASE_URL', 1),
  (2, 'qwen', 'cloud', 'QWEN_API_KEY', 1),
  (3, 'deepseek', 'cloud', 'DEEPSEEK_API_KEY', 1);

INSERT IGNORE INTO `model_registry` (`id`, `model_code`, `model_type`, `provider_id`, `capabilities`, `status`) VALUES
  (1, 'private-qwen2.5-14b', 'llm', 1, JSON_ARRAY('chat', 'score', 'summary'), 1),
  (2, 'qwen-plus', 'llm', 2, JSON_ARRAY('chat', 'score', 'summary'), 1),
  (3, 'deepseek-chat', 'llm', 3, JSON_ARRAY('chat', 'score', 'summary'), 1);

INSERT IGNORE INTO `model_routes` (`id`, `task_type`, `data_level`, `model_id`, `priority`, `fallback_policy`, `enabled`) VALUES
  (1, 'chat', 'sensitive', 1, 10, 'PRIVATE_ONLY', 1),
  (2, 'score', 'sensitive', 1, 10, 'PRIVATE_ONLY', 1),
  (3, 'chat', 'internal', 2, 10, 'ALLOW_CLOUD', 1),
  (4, 'chat', 'public', 2, 10, 'ALLOW_CLOUD', 1),
  (5, 'score', 'internal', 2, 10, 'ALLOW_CLOUD', 1),
  (6, 'summary', 'internal', 2, 10, 'ALLOW_CLOUD', 1);

INSERT IGNORE INTO `agent_definitions` (`id`, `code`, `name`, `version`, `status`, `config_json`) VALUES
  (1, 'orchestrator', '主控规划Agent', 1, 'ACTIVE', JSON_OBJECT('role', 'planner', 'max_steps', 8)),
  (2, 'knowledge', '教学知识检索Agent', 1, 'ACTIVE', JSON_OBJECT('role', 'rag', 'max_steps', 4)),
  (3, 'evaluator', '对练评分Agent', 1, 'ACTIVE', JSON_OBJECT('role', 'scoring', 'max_steps', 4)),
  (4, 'reviewer', '事实与安全审核Agent', 1, 'ACTIVE', JSON_OBJECT('role', 'safety', 'max_steps', 2));

INSERT IGNORE INTO `agent_tool_definitions` (`id`, `tool_code`, `name`, `input_schema`, `permission_scope`, `status`) VALUES
  (1, 'knowledge_search', '教学知识库检索工具', JSON_OBJECT('type', 'object', 'required', JSON_ARRAY('query')), 'practice:session:use', 1),
  (2, 'practice_score_eval', '对练评分计算工具', JSON_OBJECT('type', 'object', 'required', JSON_ARRAY('transcript')), 'practice:session:use', 1),
  (3, 'tenant_admin_export', '租户全量数据导出工具', JSON_OBJECT('type', 'object'), 'iam:org:manage', 1);
