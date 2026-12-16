# 汇贤学堂 AI 对练平台 — 任务跟踪表 (`TASK-TRACKER.md`)

| 任务编号 | 任务名称 | 依赖 | 状态 | 核心交付物与验证结果 |
| :--- | :--- | :--- | :--- | :--- |
| TASK-000 | 项目扫描与实施规划 | — | DONE | `docs/v1-ai-practice/project-audit.md` 等 4 份审计文档 |
| TASK-001 | 建立 `ai-practice` 服务 | TASK-000 | DONE | `services/ai-practice/`、`typecheck`/`lint`/`test`/`build` 通过 |
| TASK-002 | 数据库增量迁移 | TASK-000 | DONE | `migrations/0001_ai_practice_init.{up,down}.sql`、`migrations.test.ts` 通过 |
| TASK-003 | ThinkPHP 基础业务 API | TASK-002 | DONE | `Practice.php` 与 8 个模型、`php -l` 全部通过 |
| TASK-004 | 统一模型适配层 | TASK-001 | DONE | `src/providers/llm/*`、`llm-adapter.test.ts` 4/4 通过 |
| TASK-005 | AI 角色与场景引擎 | TASK-001, 004 | DONE | `role-engine.ts`、`scenario-engine.ts`、`context-assembler.ts` |
| TASK-006 | 文字对练闭环 | TASK-002, 003, 005 | DONE | `dialogue.service.ts`、`dialogue.route.ts`、10 轮测试通过 |
| TASK-007 | Dify 评分工作流 | TASK-006 | DONE | `dify.client.ts`、`evaluation.*`、防幻觉与幂等测试通过 |
| TASK-008 | LiveKit 实时语音服务 | TASK-004, 006 | REVIEW | `livekit-token.service.ts`、`services/livekit-agent/`；待 LiveKit Server 与真机联调 |
| TASK-009 | 前端文字对练 | TASK-006 | DONE | `api/practice.js`、`practice-sse.js`、`pages/practice/` |
| TASK-010 | 前端实时语音对练 | TASK-008 | REVIEW | `practice-voice.js`、`session-voice.vue`；待 Android/HarmonyOS 真机验证 |
| TASK-011 | 训练报告与历史页 | TASK-007 | DONE | `report-detail.vue`、`history.vue` |
| TASK-012 | 用量与成本统计 | TASK-004, 007, 008 | DONE | `usage.*`、`usage-and-voice.test.ts` 幂等计费通过 |
| TASK-013 | 安全与性能测试 | TASK-009~012 | DONE | `security-and-rate-limit.test.ts` 全部通过 |
| TASK-014 | 部署与交付 | TASK-013 | REVIEW | `docker-compose.ai-practice.yml`、`docs/v1-ai-practice/*`；待启动 Docker daemon 实机部署 |
