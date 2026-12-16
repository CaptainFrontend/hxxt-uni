-- 汇贤学堂 AI 对练平台 V2.0 — 标准训练场景配置模型与「述职对练 SC-REPORT-001」（回滚）

DELETE FROM `ai_practice_scenario` WHERE `id` IN (101, 102, 103);
DELETE FROM `ai_practice_role` WHERE `id` IN (101, 102, 103);
DELETE FROM `ai_practice_course` WHERE `id` = 101;

DROP TABLE IF EXISTS `practice_scene_reviews`;
DROP TABLE IF EXISTS `practice_scene_versions`;
DROP TABLE IF EXISTS `practice_scene_templates`;
