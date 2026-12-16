# 汇贤学堂 V2.0 视频与数字人对练系统 — 项目现状审计报告（TASK-A）

**审计时间：** 2026-12-09  
**审计范围：** `f:\project\hxxt-uni` 工作区（只读盘点，未修改任何核心业务代码）  
**目标场景：** `SC-REPORT-001`（述职汇报对练）升级为 V2.0 视频与数字人实时对练

---

## 1. 服务运行状态与端口清单

| 服务 | 位置 / 容器 | 端口 | 实测状态 | 说明 |
|---|---|---|---|---|
| AI 对练与 V2.0 核心服务 | `services/ai-practice`（Node.js 24 + TS + Fastify） | `0.0.0.0:3100` | `200 OK` (`/health`) | 已包含 17 个业务模块与 15 组单元测试（31 用例全过） |
| LiveKit Agent Worker | `services/livekit-agent` | — | 代码骨架已构建 | `src/agent.ts`、`src/voice-session-bridge.ts` |
| ThinkPHP 业务后端 | `apps/hxxt-admin`（PHP 7.4 / TP 5.0.24） | `0.0.0.0:8088` | `200 OK` (`/api/practice/courses`) | 存量业务 API + `Practice.php` 对练聚合层 |
| LiveKit Server | Docker `hxxt-livekit` (`livekit/livekit-server:latest`) | `7880` / `7881` | `200 OK` | 本地实时音视频信令与媒体服务器 |
| MySQL 8.0 | Docker `hxxt-test-mysql` (`mysql:8.0`) | `127.0.0.1:3308` | 运行中（`hxxt_local`） | 443 张表（存量 + V1.0 + V2.0 全量迁移） |
| Dify 评分工作流栈 | Docker `docker-nginx-1` 等 14 容器 | `127.0.0.1:5080` | `200 OK` | 已发布 V1.0 评分 Workflow |
| Redis | Docker `docker-redis-1`（Dify 内部） | 容器内 `6379` | Healthy | 若独立用于对练会话缓存需暴露/配置专用 Redis |

---

## 2. Git 仓库与未提交文件状态（严禁覆盖）

- 工作区根目录 `f:\project\hxxt-uni` 非独立 Git 仓库，核心子项目为独立仓库：
  - `apps/hxxt-admin`：已修改 `application/api/controller/Practice.php`（保留，禁止重置）。
  - `apps/hxxt-harmonyos`：已修改 `config/config.js`、`pages.json`、`static/envType.js`，新增 `api/practice.js`、`pages/practice/`、`utils/practice-sse.js`、`utils/practice-voice.js`（保留，禁止重置）。

---

## 3. 现有代码模块与可复用资产

### 3.1 `services/ai-practice/src/modules/`（17 个已验证模块）
- **V1.0 对练底座**：`dialogue`、`evaluation`、`role`、`scenario`、`session`、`usage`、`voice`
- **V2.0 已落地模块**：
  - `iam`（多租户 JWT 与 RBAC）
  - `lms`（课程/班级/考试/证书）
  - `commerce`（订单/支付回调幂等/权益账本/对账）
  - `model-gateway`（私有 vLLM + 云端模型路由与敏感数据治理拦截）
  - `agent-runtime`（通用 DAG 编排、工具权限审计、人工审批）
  - `model-ops`（PII 脱敏、QLoRA 任务、评测准入与灰度回滚）
  - `speech`（ASR/TTS 适配接口、术语热词纠偏与 CER 评测）
  - `media`（LiveKit 房间 JWT、录音授权门禁、转录纪要、数字人资产授权与任务入队）
  - `scenes`（**标准场景配置引擎**，已落库 `SC-REPORT-001` 述职汇报对练：6 类型、3 领导角色、3 难度动态追问、7 维 100 分证据评分与人工复核）
  - `analytics`（`/metrics` Prometheus 指标与租户聚合看板）

### 3.2 数据库表盘点（`hxxt_local` 共 443 张表，0001~0007 迁移全部 `APPLIED`）
- 存量表：`eb_*`（306 张）、`rd_*`（47 张）——**严禁修改或删除**
- V1.0 表：`ai_practice_*`（11 张，已同步写入 `SC-REPORT-001` 课程 `id=101` 与初/中/高级场景 `id=101~103`）
- V2.0 表：`iam_*`（13）、`lms_*`（15）、`commerce_*`（11）、`model_*`（12）、`agent_*`（11）、`media_*`（6）、`avatar_*`（4）、`practice_scene_*`（3）、`analytics_*`（2）、`audit_*`（2）——**禁止重复建表**

### 3.3 UniApp 多端页面（`apps/hxxt-harmonyos/pages/practice/`）
- 已有 8 个页面：`index.vue`、`course-list.vue`、`course-detail.vue`、`session-prepare.vue`、`session-chat.vue`、`session-voice.vue`、`report-detail.vue`（已支持 7 维评分与问答复盘）、`history.vue`。
- **缺失页面**：`session-video.vue`（视频与数字人实时对练页，含摄像头预览、数字人视频流展示、实时字幕、打断控制与视频降级语音提示）。

---

## 4. 本机 Python 与 GPU 硬件审计（关键约束）

- **Python 版本**：`Python 3.11.15`（已安装）
- **本机 GPU**：`NVIDIA GeForce GTX 1060 3GB (3072 MiB VRAM)`
- **关键架构结论**：
  - MuseTalk / LiveTalking 全量 FP16 模型实时推理通常需要 **8GB ~ 12GB 以上显存**（如 RTX 3060 12G / 4090 / A10 / L4）。
  - 因此 `services/avatar-engine`（Python 独立服务）必须：
    1. 独立 Docker 容器化部署，提供标准 `AvatarEngine` 抽象接口（`createSession` / `pushAudio` / `setExpression` / `playAction` / `interrupt` / `closeSession` / `getStatus`）。
    2. 内置真实的 **MuseTalk** 与 **LiveTalking** 适配器（生产 GPU 节点按环境变量开启）以及 `nvidia-smi` 实时显存/利用率监控。
    3. 当 GPU 显存不足或外部引擎离线时，明确上报状态并支持 **音画同步层平滑降级为纯语音对练**，绝不阻塞业务 API。

---

## 5. 差距汇总与 TASK-B ~ TASK-H 实施路径

| 任务 | 复用已有能力 | 需新增/补齐的核心能力 |
|---|---|---|
| **TASK-B** 实时通信 | `hxxt-livekit` 容器、`LiveKitTokenService`、`MediaService` | 房间关闭/轨道管理/断线重连策略、`livekit.yaml` + `docker-compose` 配置与自动化测试 |
| **TASK-C** Agent Runtime | `agent-runtime`、`scenes`、`model-gateway` | 统一实时对练 `VideoPracticeOrchestrator`（Session/Scenario/Conversation/Voice/Avatar/Evaluation 6 大协作 Agent + 统一 `SessionContext` + 超时重试与状态持久化） |
| **TASK-D** Voice Agent | `speech` 模块 | VAD 状态机、流式 TTS 分片事件、实时字幕广播、打断与播放状态同步 |
| **TASK-E** Avatar Engine | `avatar_*` 4 表与授权门禁 | 独立 Python `services/avatar-engine`（FastAPI + Docker + `MuseTalk` / `LiveTalking` 适配器 + 7 个标准接口 + GPU 监控） |
| **TASK-F** 实时音画同步 | LiveKit DataChannel / 音频队列 | 音频分片序号、PTS 时间戳、打断时队列清空（flush）、异常恢复与视频降级语音策略 + 连续打断测试 |
| **TASK-G** 述职数字人场景 | `SC-REPORT-001` 配置与七维评分 | 复用已有 `SceneEngineService` 接入 Orchestrator，零重复业务引擎 |
| **TASK-H** 前端视频对练 | `pages/practice/*`、`api/practice.js`、`utils/practice-voice.js` | 新增 `pages/practice/session-video.vue` 与准备页视频入口，完成 H5 实测并输出 Android/HarmonyOS 真机验证清单 |

---

## 6. 审计结论

- 现有 V1.0 与 V2.0 Phase 0~6 基础服务健康运行、测试全绿，无破坏风险。
- 已明确本机 3GB 显存约束与外部推理部署边界。
- **TASK-A 审计完成，等待确认后按顺序启动 TASK-B ~ TASK-H。**
