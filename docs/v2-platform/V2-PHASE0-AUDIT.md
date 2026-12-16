# 汇贤学堂 AI 对练平台 V2.0 — Phase 0 资产盘点报告（TASK-200 ~ TASK-205）

> **盘点日期**：2026-12-09  
> **盘点范围**：`f:\project\hxxt-uni` 工作区（只读核验，未修改任何业务代码、数据库或 Git 历史）

---

## 1. TASK-200：项目目录、服务资产、端口与 Git 状态

### 1.1 服务与容器运行清单（现场实测）
| 组件 / 容器 | 路径 / 容器名 | 端口 | 实测状态 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| **AI 编排服务** | `services/ai-practice` | `3100` | `healthy` | Node.js 24 + TS + Fastify，连 `3308/hxxt_local` |
| **ThinkPHP 业务后端** | `apps/hxxt-admin` | `8088` | `code=0` | PHP 7.4 + TP5.0.24，连 `3308/hxxt_local` |
| **测试业务 MySQL** | `hxxt-test-mysql` (Docker) | `3308` | `Up` | MySQL 8.0，已全量同步 `hx_school_test`（353 表）+ 11 张 `ai_practice_*` 表 |
| **Dify 工作流平台** | `docker-nginx-1` 等 14 个容器 | `5080` | `HTTP 200` | 含 `docker-api-1`、`weaviate`、`postgres`、`redis`、`sandbox` |
| **LiveKit Server** | `hxxt-livekit` (Docker) | `7880` / `7881` | `HTTP 200` | 本地开发模式，支持房间 JWT 签发 |
| **LiveKit Agent Worker** | `services/livekit-agent` | — | 编译通过 | 已完成打断与转录桥接骨架，待接入实时 ASR/TTS 管线 |
| **UniApp 学员端** | `apps/hxxt-harmonyos` | `6060` (HBuilderX) | 已就绪 | Vue 3.4 + Pinia + Vite + `uview-next` |

### 1.2 Git 状态与未提交修改清单
- **工作区根目录** (`f:\project\hxxt-uni`)：无 `.git`（混合 Workspace 模式）。
- **`apps/hxxt-harmonyos`**（当前分支 `harmonyos-app`）：
  - Modified：`config/config.js`（开发环境指向本地 `8088`）、`pages.json`（新增 8 个对练路由）、`static/envType.js`（当前为 `development`）
  - Untracked：`api/practice.js`、`pages/practice/`（8 个 Vue 页面）、`utils/practice-sse.js`、`utils/practice-voice.js`
- **`apps/hxxt-admin`**（当前分支 `yzh`）：
  - Modified：`application/api/controller/Practice.php`（新增对练业务控制器；`application/api/model/practice/` 8 个模型、`.env`、`public/` 为本地新增或已忽略文件）

---

## 2. TASK-201：ThinkPHP API、数据库与用户体系核对

### 2.1 MySQL (`hxxt_local`) 表结构盘点
- **总表数**：**364 张**，其中原业务 `eb_*` 表 **306 张**，V1.0 AI 对练 `ai_practice_*` 表 **11 张**（10 张业务表 + `ai_practice_schema_migrations`）。
- **关键主键类型核实**（V2.0 IAM / LMS / 商业化迁移关键约束）：
  - `eb_user.uid`：`int unsigned`（主键）
  - `eb_user_login_record.id`：`int`（主键）
  - `eb_special.id`：`int`（主键，现有课程/专栏主表）
  - `eb_store_order.id`：`int unsigned`（主键，现有商城/课程订单表）
  - `ai_practice_session.id` / `ai_practice_message.id`：`bigint unsigned`（主键）

### 2.2 现有认证与 API 机制
- **认证链**：`AuthController` → `User::getActiveUid()` → `firebase/php-jwt` (`HS256`) + `eb_user_login_record` + Redis（`login_uid_{uid}_{record_id}`）。
- **已验证 API**：`/api/index/config`（`code=0`）、`/api/index/newIndex`（`code=0`）、`/api/login/accountLogin`（`code=0`）、`/api/practice/*`（课程、详情、场景、会话创建、SSE 代理、交卷自动评分、语音 `voice_token`、报告与历史）。
- **已暴露的兼容性约束**：前端 `utils/request.js` 会自动拦截响应体中的 `data.token` / `data.jwt_str` 覆写本地 `Authorization`，因此非登录类 Token 接口必须避开 `data.token` 字段名（V1.0 已用 `voice_token` 规避）。

---

## 3. TASK-202：Node.js AI Service 模块与测试报告

### 3.1 代码模块清单（`services/ai-practice/src/`）
- `common/errors.ts`：统一错误码与 `AppError`
- `infrastructure/`：`config/env.ts`、`auth/internal-auth.ts`、`database/migrate.ts`、`health/health.route.ts`、`logger/logger.ts`（含敏感字段脱敏）、`security/rate-limiter.ts`
- `providers/`：`llm/`（`openai-compatible`、`qwen`、`deepseek`、`doubao`、`llm-registry`、`llm-errors`）+ `stt` / `tts` / `realtime` 接口契约
- `integrations/dify/dify.client.ts`：Dify Workflow HTTP 客户端
- `modules/`：`role`、`scenario`、`session`、`dialogue`、`evaluation`、`usage`、`voice`

### 3.2 现场测试证据（2026-12-09 实测）
- `pnpm --dir services/ai-practice run typecheck`：**通过（0 错误）**
- `pnpm --dir services/ai-practice test`：**8 个测试文件 / 19 条用例全部通过（1.06s）**
- `pnpm --dir services/livekit-agent run typecheck`：**通过（0 错误）**
- **端到端实测已验证**：真实 MySQL 8.0 迁移/回滚、通义千问 SSE 流式对话落库、本地 Dify `5080` 评分与学员消息证据校验、LiveKit Token 签发与转录入库。

---

## 4. TASK-203 & TASK-204：Dify 与 LiveKit 现状证据

- **Dify (`127.0.0.1:5080`)**：
  - 14 个核心容器全部运行健康（含 `weaviate` 向量库与 `postgres`）。
  - 已发布 `AI Trainer Scorer` 评分工作流（模型 `qwen3.8-flash`，输入 `session_id`/`scenario_name`/`scenario_objectives`/`transcript_json`，输出 `result`），并通过 `ai-practice` 实测返回结构化 5 维度评分。
  - **缺失**：尚未建立企业级多租户知识库隔离、RAG 评测集与多 Agent DAG 编排。
- **LiveKit (`127.0.0.1:7880-7881`)**：
  - `hxxt-livekit` 容器运行中（`GET /` 返回 `200 OK`），`ai-practice` 已能签发房间级 HS256 JWT 并写入转录消息。
  - **缺失**：`services/livekit-agent` 尚未接入真实的云端/开源实时 ASR + TTS 音频流管线；前端 `practice-voice.js` 尚未接入 `livekit-client` 真实 WebRTC Room 推拉流。

---

## 5. TASK-205：UniApp 页面与跨端兼容性盘点

- **现有对练页面（`apps/hxxt-harmonyos/pages/practice/`，共 8 页）**：
  `index.vue`、`course-list.vue`、`course-detail.vue`、`session-prepare.vue`、`session-chat.vue`、`session-voice.vue`、`report-detail.vue`、`history.vue`（均已统一为汇贤品牌红系、修复 `calc(100vh - var(--window-top))` 布局并接入 `uni.scss` 安全区 Mixin）。
- **跨端兼容现状**：
  - **H5**：页面渲染、登录、选课与文字对练已实测；浏览器麦克风采集需 `localhost` 或 `HTTPS` 安全上下文。
  - **Android / HarmonyOS**：尚未在真机上完成 WebRTC 推拉流、后台音频焦点与麦克风权限实测（列为 V2.0 Phase 5 / M5 必过验收项）。
  - **TypeScript 现状**：`apps/hxxt-harmonyos` 仍为纯 JS（无 `tsconfig.json`），V2.0 新增复杂模块（会议、数字人、LMS）建议增量引入 TypeScript。
