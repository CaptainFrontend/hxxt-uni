# 汇贤学堂 AI 对练平台 — 实施规划与任务依赖 (`implementation-plan.md`)

> **制定依据**：[PRD.md](./PRD.md) 与 `TASK-000` 项目扫描结果

---

## 1. 需要新增的服务与目录

在 `f:\project\hxxt-uni\` 下新增与扩展以下模块：

1. **AI 对练核心编排服务**：`services/ai-practice/`（Node.js 24+ / TypeScript 严格模式 / Vitest / ESLint / Prettier / Dockerfile）
   - `src/modules/`：Session、Dialogue、Role、Scenario、Evaluation、Usage 模块
   - `src/providers/`：LLM（Qwen / DeepSeek / Doubao）、STT、TTS、Realtime 适配器
   - `src/integrations/`：ThinkPHP API 客户端、Dify Workflow 客户端、Langfuse 观测、OSS 存储
   - `src/infrastructure/`：MySQL 连接池/迁移、Redis 状态与限流、日志与健康检查
2. **LiveKit 实时语音服务**：`services/livekit-agent/`（基于 LiveKit Agents Node Starter，与 `ai-practice` 共享 Session 协议）
3. **前端新增页面模块**（于 `apps/hxxt-harmonyos/pages/practice/`）：
   - `index.vue`、`course-list.vue`、`course-detail.vue`、`scenario-list.vue`、`scenario-detail.vue`、`role-detail.vue`、`session-prepare.vue`、`session-chat.vue`、`session-voice.vue`、`session-result.vue`、`report-detail.vue`、`history.vue`
   - 配套 API 封装、SSE 流式封装、LiveKit 语音连接封装（并增量配置 `tsconfig.json` 支持新模块 TS）。
4. **ThinkPHP 业务扩展**（于 `apps/hxxt-admin/application/api/`）：
   - 新增对练业务控制器与路由映射（仅增量新增，不改动现有认证与用户表）。
5. **交付文档目录**：`docs/v1-ai-practice/` 下的 `ARCHITECTURE.md`、`DATABASE.md`、`API.md`、`DEPLOYMENT.md`、`SECURITY.md`、`TEST-PLAN.md`、`DEVELOPMENT-PLAN.md`、`TASK-TRACKER.md`。

---

## 2. TASK-001 至 TASK-014 实际执行顺序与依赖关系

```mermaid
flowchart LR
    T000["TASK-000 项目扫描与规划"] --> T001["TASK-001 建立 ai-practice 服务"]
    T000 --> T002["TASK-002 数据库迁移与索引"]
    T001 --> T004["TASK-004 AI 模型适配层"]
    T002 --> T003["TASK-003 ThinkPHP 基础业务 API"]
    T001 --> T005["TASK-005 角色与场景引擎"]
    T004 --> T005
    T002 --> T006["TASK-006 文字对练闭环"]
    T003 --> T006
    T005 --> T006
    T006 --> T007["TASK-007 Dify 评分工作流"]
    T006 --> T009["TASK-009 前端文字对练"]
    T007 --> T011["TASK-011 前端训练报告"]
    T004 --> T008["TASK-008 LiveKit 实时语音服务"]
    T006 --> T008
    T008 --> T010["TASK-010 前端实时语音对练"]
    T004 --> T012["TASK-012 用量与成本统计"]
    T007 --> T012
    T008 --> T012
    T009 --> T013["TASK-013 安全与性能测试"]
    T010 --> T013
    T011 --> T013
    T012 --> T013
    T013 --> T014["TASK-014 Docker 部署与交付"]
```

### 分阶段实施路线（严格遵循 PRD 9.2）

- **Phase 0（当前阶段 — 已完成扫描）**：`TASK-000` 项目扫描、冲突核对与实施规划。
- **Phase 1（基础设施与数据基座）**：
  - `TASK-001`：搭建 `services/ai-practice`（Node.js + TypeScript + Vitest + 健康检查 + Dockerfile）。
  - `TASK-002`：编写并验证 10 张核心表增量迁移脚本（`utf8mb4`、索引、可回滚）。
- **Phase 2（基础业务与模型底座）**：
  - `TASK-003`：ThinkPHP 增量业务 API（课程、角色、场景、会话、历史、权限校验）。
  - `TASK-004`：统一模型适配层（LLM Interface + 首个云端模型 + SSE 流式 + 超时/错误分类）。
  - `TASK-005`：AI 角色与场景引擎（Prompt 模板、角色/场景上下文、摘要压缩）。
- **Phase 3（核心文字对练闭环 — P0）**：
  - `TASK-006`：文字对练服务端闭环（10 轮以上上下文、幂等结束、异常防重）。
- **Phase 4（AI 自动评分 — P0）**：
  - `TASK-007`：Dify 评分工作流与 JSON Schema 校验、证据消息 ID 绑定、幂等重试。
- **Phase 5（实时语音能力 — P1）**：
  - *前置 Spike*：验证 HarmonyOS / Android 端 LiveKit WebRTC 与麦克风采集兼容性。
  - `TASK-008`：LiveKit 实时语音 Agent Worker（Token 签发、房间鉴权、打断、转录同步至同一 Session）。
- **Phase 6（前端完整集成 — P0/P1）**：
  - `TASK-009`：UniApp 文字对练全流程页面（`apps/hxxt-harmonyos` 工程）。
  - `TASK-011`：训练报告与历史记录页面。
  - `TASK-010`：实时语音对练页面与 H5/Android/HarmonyOS 实机验证。
  - `TASK-012`：模型用量与成本统计闭环。
- **Phase 7（测试与容器化交付）**：
  - `TASK-013`：安全越权、Token 过期、限流、并发与脱敏测试。
  - `TASK-014`：Docker Compose 编排、环境配置、监控与上线/回滚文档交付。

---

## 3. 进入下一阶段（TASK-001）的准入条件

1. 确认 `project-audit.md` 中列出的 **3 项待确认事项**（表前缀、前端覆盖范围、外部基础设施就绪度）。
2. 人工验收 `TASK-000` 交付的四份文档无误后，再启动 `TASK-001` 与 `TASK-002`。
