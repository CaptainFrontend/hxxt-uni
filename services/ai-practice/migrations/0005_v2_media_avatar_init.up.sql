-- 汇贤学堂 AI 对练平台 V2.0 — Phase 5 多人会议与 AI 数字人增量迁移（正向）

-- ==================== 多人实时会议表（6 张表） ====================

CREATE TABLE IF NOT EXISTS `media_rooms` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `room_name` VARCHAR(128) NOT NULL,
  `title` VARCHAR(160) NOT NULL DEFAULT '',
  `room_type` VARCHAR(32) NOT NULL DEFAULT 'meeting' COMMENT 'meeting / classroom / practice',
  `recording_consent` TINYINT NOT NULL DEFAULT 0 COMMENT '是否已获得录音授权 1是 0否',
  `status` VARCHAR(24) NOT NULL DEFAULT 'OPEN' COMMENT 'OPEN / ENDED',
  `created_by` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ended_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_media_room_name` (`room_name`),
  KEY `idx_media_room_tenant` (`tenant_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='多人音视频会议房间表';

CREATE TABLE IF NOT EXISTS `media_room_members` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `room_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `identity` VARCHAR(128) NOT NULL COMMENT 'LiveKit 轨道发言人唯一身份标识',
  `display_name` VARCHAR(100) NOT NULL DEFAULT '',
  `muted` TINYINT NOT NULL DEFAULT 0,
  `joined_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `left_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_media_room_member` (`room_id`, `user_id`),
  KEY `idx_media_member_identity` (`room_id`, `identity`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='会议房间成员与轨道身份映射表';

CREATE TABLE IF NOT EXISTS `media_tracks` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `room_id` BIGINT UNSIGNED NOT NULL,
  `member_id` BIGINT UNSIGNED NOT NULL,
  `track_type` VARCHAR(24) NOT NULL COMMENT 'audio / video / screen',
  `track_ref` VARCHAR(128) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_media_track_room` (`room_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='会议媒体轨道表';

CREATE TABLE IF NOT EXISTS `media_recordings` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `room_id` BIGINT UNSIGNED NOT NULL,
  `storage_key` VARCHAR(255) NOT NULL,
  `duration` INT UNSIGNED NOT NULL DEFAULT 0,
  `status` VARCHAR(24) NOT NULL DEFAULT 'RECORDING' COMMENT 'RECORDING / COMPLETED / FAILED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_media_rec_room` (`room_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='会议录音录像元数据表';

CREATE TABLE IF NOT EXISTS `media_transcripts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `room_id` BIGINT UNSIGNED NOT NULL,
  `speaker_id` VARCHAR(128) NOT NULL COMMENT '对应 media_room_members.identity',
  `start_ms` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `end_ms` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `content` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_media_trans_room_time` (`room_id`, `start_ms`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='会议实时ASR转录时间轴表';

CREATE TABLE IF NOT EXISTS `media_meeting_reports` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `room_id` BIGINT UNSIGNED NOT NULL,
  `summary` TEXT NOT NULL,
  `decisions_json` JSON NULL,
  `actions_json` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_media_report_room` (`room_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='会议纪要与行动项表';

-- ==================== AI 数字人表（4 张表） ====================

CREATE TABLE IF NOT EXISTS `avatar_assets` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `asset_type` VARCHAR(32) NOT NULL DEFAULT '2d_video' COMMENT '2d_video / 3d_mesh / live_stream',
  `storage_key` VARCHAR(255) NOT NULL DEFAULT '',
  `license_status` VARCHAR(24) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING / AUTHORIZED / REVOKED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_avatar_tenant_license` (`tenant_id`, `license_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI数字人形象资产与授权表';

CREATE TABLE IF NOT EXISTS `avatar_voice_profiles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `avatar_id` BIGINT UNSIGNED NOT NULL,
  `tts_model_id` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `voice_config_json` JSON NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_avatar_voice` (`avatar_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='数字人音色与语速情绪配置表';

CREATE TABLE IF NOT EXISTS `avatar_tasks` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `avatar_id` BIGINT UNSIGNED NOT NULL,
  `script_ref` TEXT NOT NULL,
  `task_type` VARCHAR(32) NOT NULL DEFAULT 'pre_generated_video' COMMENT 'pre_generated_video / lip_sync_stream / realtime_interactive',
  `status` VARCHAR(24) NOT NULL DEFAULT 'QUEUED' COMMENT 'QUEUED / PROCESSING / SUCCEEDED / FAILED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_avatar_task_tenant` (`tenant_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='数字人生成与互动任务表';

CREATE TABLE IF NOT EXISTS `avatar_task_outputs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `task_id` BIGINT UNSIGNED NOT NULL,
  `video_key` VARCHAR(255) NOT NULL DEFAULT '',
  `audio_key` VARCHAR(255) NOT NULL DEFAULT '',
  `duration` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_avatar_out_task` (`task_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='数字人任务产出元数据表';
