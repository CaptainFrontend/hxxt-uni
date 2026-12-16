-- 汇贤学堂 AI 对练平台增量初始化迁移（回滚）
-- 按依赖逆序删除 ai_practice_* 表，不影响任何现有业务表

DROP TABLE IF EXISTS `ai_practice_usage`;
DROP TABLE IF EXISTS `ai_practice_model_config`;
DROP TABLE IF EXISTS `ai_practice_prompt`;
DROP TABLE IF EXISTS `ai_practice_score_detail`;
DROP TABLE IF EXISTS `ai_practice_evaluation`;
DROP TABLE IF EXISTS `ai_practice_message`;
DROP TABLE IF EXISTS `ai_practice_session`;
DROP TABLE IF EXISTS `ai_practice_scenario`;
DROP TABLE IF EXISTS `ai_practice_role`;
DROP TABLE IF EXISTS `ai_practice_course`;
