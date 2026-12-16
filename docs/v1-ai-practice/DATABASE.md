# 汇贤学堂 AI 对练平台 — 数据库设计 (`DATABASE.md`)

## 1. 增量表清单（`ai_practice_*`）

全部表位于现有 MySQL 实例中，显式指定 `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`，不改动任何原有 `eb_*` 表结构：

1. `ai_practice_course`：对练课程
2. `ai_practice_role`：AI 角色配置
3. `ai_practice_scenario`：训练场景与评分规则（索引 `idx_scenario_course_id`）
4. `ai_practice_session`：统一对练会话（唯一索引 `uniq_session_no`、联合索引 `idx_session_user_created`）
5. `ai_practice_message`：消息与转录记录（唯一索引 `uniq_message_no`、`uniq_session_sequence`；索引 `idx_message_session_id`、`idx_message_user_id`）
6. `ai_practice_evaluation`：评分主表（唯一索引 `uniq_evaluation_session_id`）
7. `ai_practice_score_detail`：维度评分明细（索引 `idx_score_detail_evaluation_id`）
8. `ai_practice_prompt`：Prompt 模板与版本
9. `ai_practice_model_config`：模型非敏感配置（严禁存储明文 API Key）
10. `ai_practice_usage`：模型用量与成本统计（索引 `idx_usage_session_id`、`idx_usage_user_created`）

## 2. 迁移与回滚

- 正向迁移：[0001_ai_practice_init.up.sql](file:///f:/project/hxxt-uni/services/ai-practice/migrations/0001_ai_practice_init.up.sql)
- 回滚脚本：[0001_ai_practice_init.down.sql](file:///f:/project/hxxt-uni/services/ai-practice/migrations/0001_ai_practice_init.down.sql)
- 执行器：[migrate.ts](file:///f:/project/hxxt-uni/services/ai-practice/src/infrastructure/database/migrate.ts)（通过 `ai_practice_schema_migrations` 实现幂等执行）。
