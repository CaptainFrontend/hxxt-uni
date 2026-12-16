# 汇贤学堂 AI 对练平台 V2.0 生产部署、运维与回滚手册

## 1. 混合部署拓扑

| 区域 | 组件 | 职责 |
|---|---|---|
| 自有/私有环境 | `services/ai-practice`（Node.js 24 + TS） | V1.0 对练 + V2.0 IAM / LMS / 商业化 / 模型网关 / 多 Agent / 模型运维 / 媒体 / 看板 |
| 自有/私有环境 | `apps/hxxt-admin`（ThinkPHP 5.0） | 存量业务 API 与用户系统（`eb_*` 表零破坏） |
| 自有/私有环境 | MySQL 8.0 + Redis | 核心业务与 V2.0 增量表（6 组可回滚迁移共 76 张新表） |
| 自有/私有环境 | Private vLLM（可选 GPU 集群） | 敏感数据（`dataClassification=sensitive`）私有模型推理 |
| 私有/云端混合 | LiveKit Server + `services/livekit-agent` | 实时语音对练与多人会议 WebRTC |
| 私有/云端混合 | Dify + 云端 LLM（Qwen / DeepSeek / 豆包） | 评分工作流与非敏感弹性推理 |
| 观测层 | Prometheus + Grafana + Langfuse | `/metrics` 指标采集、链路追踪与成本统计 |

---

## 2. 关键环境变量清单（严禁提交至 Git）

| 变量名 | 说明 | 所属模块 |
|---|---|---|
| `MYSQL_HOST` / `MYSQL_PORT` / `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD` | MySQL 连接配置 | 全局 |
| `INTERNAL_SERVICE_SECRET` | ThinkPHP ↔ `ai-practice` 内部鉴权密钥 | V1.0 / V2.0 |
| `IAM_JWT_SECRET` | V2.0 统一用户中心 Access/Refresh JWT 密钥 | Phase 1 IAM |
| `PAYMENT_CALLBACK_SECRET` | 支付回调 HMAC-SHA256 验签密钥 | Phase 2 商业化 |
| `QWEN_API_KEY` / `DEEPSEEK_API_KEY` / `DOUBAO_API_KEY` | 云端模型密钥 | Phase 3 模型网关 |
| `PRIVATE_LLM_BASE_URL` / `PRIVATE_LLM_MODEL` / `PRIVATE_LLM_API_KEY` | 私有 vLLM OpenAI 兼容推理地址 | Phase 3 模型网关 |
| `ASR_API_BASE_URL` / `ASR_API_KEY` / `TTS_API_BASE_URL` / `TTS_API_KEY` | 私有或云端 ASR/TTS 上游地址 | Phase 4 语音 |
| `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | LiveKit 实时音视频配置 | V1.0 / Phase 5 |
| `DIFY_BASE_URL` / `DIFY_SCORING_API_KEY` | Dify 评分工作流配置 | V1.0 评分 |

---

## 3. 数据库迁移与回滚操作

所有迁移脚本位于 `services/ai-practice/migrations/`（`0001` ~ `0006`），均具备成对 `.up.sql` 与 `.down.sql`：

```bash
# 查看当前迁移状态
pnpm --dir services/ai-practice run migrate:status

# 正向执行全部待应用迁移
pnpm --dir services/ai-practice run migrate:up

# 回滚最近一次迁移（按需重复执行可逐批回滚）
pnpm --dir services/ai-practice run migrate:down
```

---

## 4. 数据库备份与恢复演练命令

```bash
# 逻辑热备（InnoDB 一致性快照，不锁表）
mysqldump -h <HOST> -P <PORT> -u <USER> -p --single-transaction --routines --triggers <DATABASE> > backup_$(date +%Y%m%d_%H%M%S).sql

# 演练恢复至独立演练库（禁止直接覆盖生产库）
mysql -h <HOST> -P <PORT> -u <USER> -p <DRILL_DB> < backup_YYYYMMDD_HHMMSS.sql
```

---

## 5. 监控与告警建议

- **健康检查**：`GET /health`（200 OK）
- **Prometheus 抓取**：`GET /metrics`（采集进程运行时长 `hxxt_ai_practice_uptime_seconds`、RSS 内存 `hxxt_ai_practice_memory_rss_bytes`、堆内存 `hxxt_ai_practice_memory_heap_used_bytes`）
- **租户业务看板**：`GET /api/v2/analytics/overview`（受 IAM JWT 保护，返回课程、证书、实付订单额、模型请求/阻断数、Agent 任务、会议房间、数字人任务统计）
- **推荐告警阈值**：
  - `/health` 连续 3 次探测失败 → P0 告警
  - 普通 API P95 延迟 > 500ms 持续 5 分钟 → P1 告警
  - `model_requests` 中 `status='BLOCKED'` 突增 → 安全与私有节点可用性告警

---

## 6. 灰度发布与故障回滚流程

1. **模型版本灰度与回滚**：
   - 先通过 `POST /api/v2/model-ops/evaluations` 基准与安全评测（未通过会被门禁拦截 `403`）。
   - 调用 `POST /api/v2/model-ops/releases` 从 `rollout_percent: 10` 起步灰度。
   - 异常时立即调用 `POST /api/v2/model-ops/releases/:id/rollback` 将该版本流量归零并标记 `ROLLED_BACK`。
2. **服务容器回滚**：
   - 保留上一个已验证镜像 tag，升级失败时切回旧 tag 重启容器；如需回滚数据结构，按逆序执行 `migrate:down`。

---

## 7. V2.0 API 路由总览

- **IAM**：`POST /api/v2/iam/auth/{login,register,refresh}`, `GET /api/v2/iam/me`, `GET/POST /api/v2/iam/orgs`
- **LMS**：`GET/POST /api/v2/lms/courses`, `GET/POST /api/v2/lms/courses/:id/chapters`, `POST /api/v2/lms/classes`, `POST /api/v2/lms/classes/:id/join`, `POST /api/v2/lms/plans`, `GET/POST /api/v2/lms/progress`, `POST /api/v2/lms/exams`, `POST /api/v2/lms/exams/:id/submit`, `GET /api/v2/lms/certificates/:certNo`
- **Commerce**：`GET/POST /api/v2/commerce/products`, `POST /api/v2/commerce/orders`, `POST /api/v2/commerce/orders/:orderNo/cancel`, `POST /api/v2/commerce/payments/callback`, `GET /api/v2/commerce/entitlements`, `POST /api/v2/commerce/entitlements/consume`, `POST /api/v2/commerce/refunds`, `POST /api/v2/commerce/reconciliations`
- **Model Gateway**：`GET /api/v2/models`, `POST /api/v2/models/routes`, `POST /api/v2/models/invoke`, `GET /api/v2/models/usage`
- **Agent Runtime**：`GET/POST /api/v2/agents`, `POST /api/v2/agents/:code/prompts`, `POST /api/v2/agents/workflows`, `POST /api/v2/agents/tasks/run`, `GET /api/v2/agents/tasks/:id`, `POST /api/v2/agents/approvals/:id/decision`
- **Model Ops & Speech**：`POST /api/v2/model-ops/{datasets,datasets/:id/samples,training-jobs,evaluations,releases,releases/:id/rollback}`, `GET /api/v2/speech/voices`, `POST /api/v2/speech/{asr/evaluate,asr/transcribe,tts/synthesize}`
- **Media & Avatar**：`POST /api/v2/media/rooms`, `POST /api/v2/media/rooms/:id/{join,recordings,transcripts,report}`, `POST /api/v2/avatars/{assets,assets/:id/license,tasks}`
- **Analytics & Telemetry**：`GET /metrics`, `GET /api/v2/analytics/overview`, `POST /api/v2/analytics/audit-events`
