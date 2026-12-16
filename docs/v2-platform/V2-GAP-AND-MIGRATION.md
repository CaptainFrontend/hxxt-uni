# 汇贤学堂 AI 对练平台 V2.0 — 功能差异矩阵与迁移方案（TASK-206 ~ TASK-207）

> **制定依据**：[V2-PHASE0-AUDIT.md](./V2-PHASE0-AUDIT.md) 与 [PRD-V2.0.md](./PRD-V2.0.md)

---

## 1. TASK-206：V1.0 与 V2.0 功能差异矩阵

| 模块 | V1.0 已有能力（已验证） | V2.0 目标能力 | 差距与升级策略 | 优先级 |
| :--- | :--- | :--- | :--- | :--- |
| **统一用户中心 (IAM)** | `eb_user` 单租户账号登录、JWT + Redis 单/多端踢下线 | 多租户 (`iam_tenants`)、组织架构、RBAC + 数据范围权限、审计日志 | **双轨兼容迁移**：保留 `eb_user` 登录接口，新增 `iam_*` 映射表与租户上下文中间件，老用户无感平滑过渡 | **P0 (Phase 1)** |
| **LMS 学习系统** | 现有 `eb_special` 课程展示与学习记录 | 课程版本、章节、班级、学习计划、任务、题库考试、证书 | 复用 `eb_special` 存量数据作为迁移源，增量建立 `lms_*` 标准化领域表 | **P0 (Phase 2)** |
| **商业化与订单支付** | 现有 `eb_store_order` 订单表 | 商品/SKU/套餐、独立订单/支付/退款状态机、幂等回调、权益账本、对账 | 金额强制使用整数分；新增 `commerce_*` 表并与现有支付渠道适配 | **P0 (Phase 2)** |
| **AI 对练** | 文字 SSE 对练、Dify 5 维评分与证据校验、基础语音页 | 增加视频模式、讲师人工复核 (`practice_review_records`)、版本追溯 | 直接复用 V1.0 `ai_practice_*` 与 `services/ai-practice`，增量扩展字段与复核表 | **P0 (演进)** |
| **模型网关与混合推理** | `providers/llm/` 云端 OpenAI 兼容适配（Qwen/DeepSeek/Doubao） | 私有 vLLM 推理 + 云端混合路由、数据敏感分级拦截、限流降级、成本看板 | 将现有 `LlmProviderRegistry` 升级为独立 `model-gateway` 模块，引入 `model_*` 表与策略路由 | **P0 (Phase 3)** |
| **多 Agent 平台** | 单一 Dify 评分工作流 | 主控/教学/对练/评估/知识/会议/LMS/运营/审核 9 类 Agent + DAG Runtime + 工具权限审计 | 新建 `agent-runtime` 模块与 `agent_*` 表，封装 V1.0 评分与知识检索为首批标准 Agent | **P0 (Phase 3)** |
| **自研模型与语音 (ASR/TTS)** | 仅有 `stt`/`tts` 接口定义 | 数据脱敏清洗、LoRA/QLoRA 微调、基准评测、开源 ASR/TTS 服务与灰度回滚 | 依赖 GPU 资源确认后在 Phase 4 建立训练/评测流水线 | **P1 (Phase 4)** |
| **多人实时会议** | 单人 LiveKit Token 签发与转录入库 | 多人房间、轨道发言人映射、实时 ASR 时间轴、会议纪要与行动项、录音授权 | 基于现有 `hxxt-livekit` 与 `services/livekit-agent` 扩展 `media_*` 表与会议 Agent | **P1 (Phase 5)** |
| **AI 数字人教学** | 无 | 形象与声音授权资产、讲稿驱动预生成视频 → 流式口型同步 → 实时互动 | 严格按「预生成视频 → 流式口型 → 实时互动」三步渐进落地 | **P1 (Phase 5)** |
| **Web 管理后台 & 数据分析** | 现有 ThinkPHP 后台 (`application/admin`) | Vue 3 + TS 现代化管理端（组织/课程/订单/模型/Agent/报表） | 新建独立 Web 管理端工程，逐步承接 V2.0 管理与运营看板 | **P1 (Phase 6)** |

---

## 2. TASK-207：数据库迁移、API 兼容与部署回滚方案

### 2.1 数据库渐进迁移策略（零破坏性）
1. **表空间隔离**：
   - 严禁修改或删除现有 306 张 `eb_*` 原表结构。
   - V1.0 已建的 10 张 `ai_practice_*` 表保持稳定，V2.0 新增字段（如 `tenant_id`、`rule_version`、`model_version`）通过增量 `ALTER TABLE` 迁移（`0002_*.up.sql` / `.down.sql`）平滑升级，默认回填默认租户 `tenant_id = 1`。
   - V2.0 新域表严格按前缀分域：`iam_*`、`lms_*`、`agent_*`、`model_*`、`media_*`、`avatar_*`、`commerce_*`、`audit_*`、`analytics_*`，全部统一 `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`、UTC 时间、金额整数分。
2. **老用户 ID 兼容**：
   - `eb_user.uid` 为 `int unsigned`；`iam_users.id` 采用 `bigint unsigned`，并在 `iam_user_identities` 中建立 `(provider='legacy_eb', provider_uid=eb_user.uid)` 映射，确保老用户无感登录且历史对练/订单数据不断链。
3. **单一迁移入口**：所有 V2.0 增量 DDL 统一由 `services/ai-practice/migrations/`（或独立 `database/migrations/`）版本化管理，强制成对提供 `.up.sql` 与 `.down.sql` 并在测试库完成 `up → down → up` 验证。

### 2.2 API 兼容与服务边界演进
1. **双层路由共存**：
   - V1.0 存量接口（`/api/index/*`、`/api/login/*`、`/api/practice/*`）保持 100% 路径与响应结构兼容，ThinkPHP 继续承接现有小程序/App 流量。
   - V2.0 新能力统一挂载 `/api/v2/*`（由 Node.js `api-gateway` 或模块边界承载），并强制注入 `X-Tenant-Id` 与 `X-Trace-Id`。
2. **模块化单体起步**：
   - Phase 1–3 先在 `services/ai-practice`（升级为 `services/platform-api` 或按模块目录划分 `iam` / `lms` / `commerce` / `model-gateway` / `agent-runtime`）内建立清晰模块边界，待吞吐量与团队规模增长后再按服务独立拆包部署。

### 2.3 部署与回滚方案
- **部署演进**：Phase 1–3 沿用 `Docker Compose` 编排（MySQL + Redis + LiveKit + Dify + AI/Platform Services），Phase 4 起按需隔离 GPU 推理节点（vLLM / ASR / TTS）与在线业务节点。
- **回滚保障**：
  - 应用层：容器镜像保留最近 5 个版本 Tag，支持 1 分钟内切回上一版本。
  - 数据层：所有增量迁移均只做新增列/新增表（Additive Migration），回滚应用镜像时无需破坏已写入数据。

---

## 3. Phase 0 风险清单与正式进入 Phase 1 前待确认事项

### 3.1 关键风险
1. **本地未提交代码风险**：`apps/hxxt-harmonyos`（`config.js`、`envType.js` 指向本地 `8088`）与 `apps/hxxt-admin`（`Practice.php`）存在 V1.0 未提交修改，建议在进入 V2.0 Phase 1 前先对 V1.0 阶段成果做一次干净的分支整理或确认提交。
2. **多端音视频未实机验证**：H5 仅支持 `localhost`/`HTTPS` 麦克风；Android 与 HarmonyOS 真机 WebRTC 仍需在 Phase 5 前完成 Spike。
3. **跨库历史数据一致性**：`eb_special`、`eb_store_order` 与 V2.0 `lms_*`、`commerce_*` 存在业务重叠，需明确是“双写共存”还是“一次性迁移”。

### 3.2 需您拍板的 8 项前提决策（对应 V2.0 第 9 节）
在启动 **Phase 1（`TASK-210 ~ TASK-217` 统一用户中心 IAM）** 之前，请确认：
1. **自有 GPU 资源**：型号、显存、卡数及预算（决定 Phase 3/4 私有模型选型）。
2. **云端模型合规范围**：允许调用的云端供应商清单，以及哪些数据禁止出私域。
3. **老用户迁移策略**：是否保留 `eb_user` 手机号 + MD5 密码登录并采用登录时渐进升级哈希（如 bcrypt/argon2）？
4. **实际支付渠道与主体**：微信支付 / 支付宝 / 企业对公转账具体开通范围。
5. **用户形态**：是否支持「个人 C 端学员」与「企业 B 端多租户」并存？
6. **数字人授权来源**：形象与声音是内部讲师授权录制，还是采购第三方商用数字人？
7. **LiveKit 部署规模**：地域、预计最大并发会议人数与带宽预算。
8. **存量课程与题库迁移范围**：`eb_special` 等旧表数据是否全量迁移至 `lms_*`，还是仅新课程走 V2.0？
