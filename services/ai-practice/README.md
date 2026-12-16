# 汇贤学堂 AI 对练与 V2.0 平台服务 (`services/ai-practice`)

独立 Node.js + Fastify + TypeScript 核心服务，承接 V1.0 AI 对练闭环（文字 SSE、语音、Dify 评分）、V2.0 平台化能力（IAM 多租户、LMS、商业化、混合模型网关、多 Agent 编排、模型运维、语音纠偏、多人会议、视频与数字人对练、标准场景、数据分析）以及 V2.0 AI 智能课程与训练营引擎。

> 完整设计、验收与运维手册请参见 [../../docs/README.md](../../docs/README.md)（重点阅读 [V2.0 PRD](../../docs/v2-platform/PRD-V2.0.md)、[V2.0 运维手册](../../docs/v2-platform/V2-DEPLOYMENT-AND-RUNBOOK.md) 与 [V2.0 课程平台 API 与部署手册](../../docs/v2-course-platform/V2-COURSE-API-AND-DEPLOY.md)）。

---

## 目录结构

```text
services/ai-practice/
├── src/
│   ├── modules/              # 22 个领域业务模块
│   │   ├── session/          # V1/V2 对练会话管理
│   │   ├── dialogue/         # 流式文字对练（SSE）
│   │   ├── role/             # AI 角色引擎
│   │   ├── scenario/         # V1 场景引擎
│   │   ├── scenes/           # V2 标准训练场景（述职对练等）
│   │   ├── evaluation/       # Dify 5 维评分与证据校验
│   │   ├── usage/            # Token / 时长用量与成本统计
│   │   ├── voice/            # LiveKit 实时语音与转录同步
│   │   ├── video-practice/   # 视频与数字人对练会话（含百炼 TTS 语音合成）
│   │   ├── iam/              # V2 统一用户中心、多租户与 RBAC
│   │   ├── lms/              # V2 课程、班级、任务、考试与证书
│   │   ├── commerce/         # V2 商品、整数分订单、幂等支付与权益账本
│   │   ├── model-gateway/    # V2 混合推理路由与敏感分级拦截
│   │   ├── model-ops/        # V2 数据脱敏、微调评测与灰度回滚
│   │   ├── agent-runtime/    # V2 多 Agent DAG 编排与工具权限审批
│   │   ├── speech/           # V2 ASR / TTS 与领域术语纠偏
│   │   ├── media/            # V2 多人实时会议与数字人授权资产
│   │   ├── analytics/        # V2 运营指标聚合与审计日志
│   │   ├── edu-course/       # V2.0 课程核心（课程树、版本快照、报名学习地图）
│   │   ├── edu-activity/     # V2.0 教学活动引擎（10+ 类活动 Schema 与进度判定）
│   │   ├── edu-engines/      # V2.0 五大教学引擎（题库/游戏/素材/作业/测评/档案）
│   │   └── edu-linkage/      # V2.0 AI 角色、课程对练联动与七维成长报告
│   ├── providers/            # 统一模型适配器（llm / stt / tts / realtime，含 DashScope qwen-audio-3.1-tts-plus）
│   ├── integrations/         # 外部系统集成（dify）
│   ├── infrastructure/       # 配置、日志、数据库连接池、迁移器、Redis、健康检查
│   ├── scripts/              # 初始化脚本（seed-course-report-001.ts 等）
│   ├── common/               # 公共错误码、鉴权中间件与工具
│   ├── app.ts                # Fastify 应用组装
│   └── main.ts               # 服务启动入口（默认端口 3100）
├── migrations/               # 增量 SQL 迁移脚本（0001 ~ 0010，均成对提供 up/down）
├── tests/                    # Vitest 单元测试与集成测试
├── Dockerfile
└── package.json
```

---

## 数据库增量迁移清单（`migrations/`）

所有迁移遵循零破坏性原则（严禁修改存量 `eb_*` 表），均成对提供 `.up.sql` 与 `.down.sql`：

| 序号 | 文件 | 覆盖域 |
| :--- | :--- | :--- |
| `0001` | `0001_ai_practice_init` | V1.0 `ai_practice_*` 基础表 |
| `0002` | `0002_v2_iam_init` | V2.0 `iam_*` 统一用户与多租户权限表 |
| `0003` | `0003_v2_lms_commerce_init` | V2.0 `lms_*` 教学与 `commerce_*` 商业化表 |
| `0004` | `0004_v2_model_agent_init` | V2.0 `model_*` 网关运维与 `agent_*` 编排表 |
| `0005` | `0005_v2_media_avatar_init` | V2.0 `media_*` 会议与 `avatar_*` 数字人表 |
| `0006` | `0006_v2_audit_analytics_init` | V2.0 `audit_*` 审计与 `analytics_*` 统计表 |
| `0007` | `0007_v2_standard_scenes_init` | V2.0 标准训练场景（述职对练等）表 |
| `0008` | `0008_v2_edu_course_core` | V2.0 课程核心、版本与活动表（9 张） |
| `0009` | `0009_v2_edu_engines` | V2.0 题库、游戏、素材、作业、测评与成果档案表（17 张） |
| `0010` | `0010_v2_edu_practice_linkage` | V2.0 AI 角色、课程对练联动与能力成长表（3 张） |

---

## 常用命令

```bash
pnpm install
pnpm run dev                 # 本地热重载启动
pnpm run start               # 运行编译产物 dist/main.js
pnpm run typecheck           # TypeScript 类型检查
pnpm run lint                # ESLint 代码检查
pnpm run format:check        # Prettier 格式检查
pnpm test                    # Vitest 自动化测试
pnpm run build               # 编译输出至 dist/
```

## 数据库迁移与课程初始化

```bash
pnpm run migrate:status
pnpm run migrate:up
pnpm run migrate:down
pnpm run seed:course-report  # 幂等初始化首门标准课程 COURSE-REPORT-001
```
