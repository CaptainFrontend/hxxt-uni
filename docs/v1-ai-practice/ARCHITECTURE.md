# 汇贤学堂 AI 对练平台 — 架构设计 (`ARCHITECTURE.md`)

## 1. 总体分层架构

- **移动端（`apps/hxxt-harmonyos`）**：UniApp + Vue 3 + Pinia + `uview-next`，负责课程浏览、文字 SSE 对练、LiveKit 实时语音交互、训练报告与历史记录。
- **业务后端（`apps/hxxt-admin`）**：ThinkPHP 5.0，复用原有 JWT + Redis (`eb_user_login_record`) 认证体系，负责课程/角色/场景查询、Session 登记、权限归属校验、历史与报告查询。
- **AI 编排服务（`services/ai-practice`）**：Node.js + TypeScript 严格模式 + Fastify，负责统一模型适配器（Qwen/DeepSeek/Doubao）、角色/场景 Prompt 引擎、SSE 流式对话、Dify 评分触发与结构化校验、LiveKit Token 签发与用量统计。
- **实时语音 Worker（`services/livekit-agent`）**：对接 LiveKit Server，管理语音轮次、打断信号与统一会话转录同步。

## 2. 核心架构原则

1. **业务后端与 AI 编排分离**：ThinkPHP 不直接承载长连接 SSE 或 WebRTC。
2. **统一 Session 模型**：文字与语音共享 `ai_practice_session` 与 `ai_practice_message`。
3. **模型供应商适配器模式**：`src/providers/llm/` 屏蔽供应商差异，严禁在业务模块写死模型。
4. **Dify 专注非实时工作流**：仅承担自动评分与报告生成，不承担实时音频传输。
