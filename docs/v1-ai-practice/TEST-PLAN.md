# 汇贤学堂 AI 对练平台 — 测试计划 (`TEST-PLAN.md`)

## 1. 已执行的自动化测试（`services/ai-practice`）

- [health.test.ts](file:///f:/project/hxxt-uni/services/ai-practice/tests/health.test.ts)：`/health` 健康检查
- [migrations.test.ts](file:///f:/project/hxxt-uni/services/ai-practice/tests/migrations.test.ts)：10 表 DDL、`utf8mb4`、幂等建表、回滚脚本与必需索引校验
- [llm-adapter.test.ts](file:///f:/project/hxxt-uni/services/ai-practice/tests/llm-adapter.test.ts)：同步/流式输出、401/429 错误分类、供应商动态切换
- [role-scenario-engine.test.ts](file:///f:/project/hxxt-uni/services/ai-practice/tests/role-scenario-engine.test.ts)：多角色差异化 Prompt、上下文摘要压缩
- [dialogue-service.test.ts](file:///f:/project/hxxt-uni/services/ai-practice/tests/dialogue-service.test.ts)：10 轮连续对话顺序、SSE 内部鉴权与跨用户越权拦截
- [evaluation-service.test.ts](file:///f:/project/hxxt-uni/services/ai-practice/tests/evaluation-service.test.ts)：Dify 评分 Schema 校验、学员证据绑定、幂等防重与伪造证据拦截
- [usage-and-voice.test.ts](file:///f:/project/hxxt-uni/services/ai-practice/tests/usage-and-voice.test.ts)：`request_id` 幂等计费、LiveKit HS256 JWT 签发与跨用户拦截
- [security-and-rate-limit.test.ts](file:///f:/project/hxxt-uni/services/ai-practice/tests/security-and-rate-limit.test.ts)：Token 过期限制、关闭会话拒绝、滑动窗口限流、日志脱敏、20 并发健康检查

## 2. 需外部环境/真机完成的人工验收项

1. 测试 MySQL 实例上执行 `migrate:up` / `migrate:down`。
2. Docker Desktop / Linux 生产宿主机执行 `docker compose -f docker-compose.ai-practice.yml up -d --build`。
3. 接入真实云端 LLM/Dify/LiveKit 密钥后执行端到端联调。
4. Android 与 HarmonyOS 真机实测麦克风权限、WebRTC 音频焦点及切后台生命周期。
