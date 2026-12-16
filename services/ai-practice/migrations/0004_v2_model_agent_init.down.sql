-- 汇贤学堂 AI 对练平台 V2.0 — Phase 3 模型平台与多 Agent 增量迁移（回滚）

DROP TABLE IF EXISTS `agent_prompt_versions`;
DROP TABLE IF EXISTS `agent_approvals`;
DROP TABLE IF EXISTS `agent_memory_records`;
DROP TABLE IF EXISTS `agent_tool_calls`;
DROP TABLE IF EXISTS `agent_tool_definitions`;
DROP TABLE IF EXISTS `agent_task_steps`;
DROP TABLE IF EXISTS `agent_tasks`;
DROP TABLE IF EXISTS `agent_workflow_nodes`;
DROP TABLE IF EXISTS `agent_workflows`;
DROP TABLE IF EXISTS `agent_capabilities`;
DROP TABLE IF EXISTS `agent_definitions`;

DROP TABLE IF EXISTS `model_release_records`;
DROP TABLE IF EXISTS `model_evaluation_jobs`;
DROP TABLE IF EXISTS `model_training_jobs`;
DROP TABLE IF EXISTS `model_dataset_samples`;
DROP TABLE IF EXISTS `model_datasets`;
DROP TABLE IF EXISTS `model_usage_records`;
DROP TABLE IF EXISTS `model_requests`;
DROP TABLE IF EXISTS `model_deployments`;
DROP TABLE IF EXISTS `model_routes`;
DROP TABLE IF EXISTS `model_versions`;
DROP TABLE IF EXISTS `model_registry`;
DROP TABLE IF EXISTS `model_providers`;
