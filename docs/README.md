# 汇贤学堂（HXXT）项目文档总索引

本目录统一管理汇贤学堂 AI 对练平台（V1.0 / V2.0）、AI 智能课程与训练营平台、视频与数字人对练专项、品牌数字人 IP 视觉规范以及标准训练场景的全部设计、审计、运维与验收文档。

> 根目录工作区与多端入口说明请参见 [../README.md](../README.md)。

---

## 目录结构

```text
docs/
├── README.md                  # 本文件（唯一文档入口）
├── v2-platform/               # V2.0 平台升级（当前生效主线，M0 ~ M6，迁移 0002 ~ 0006）
├── v2-course-platform/        # V2.0 AI 智能课程与训练营平台（TASK-301 ~ TASK-316，迁移 0008 ~ 0010）
├── v2-video-avatar/           # V2.0 视频与数字人对练专项（TASK-A ~ TASK-J）
├── brand-ip/                  # 品牌数字人 IP 视觉规范与参考物料
├── scenarios/                 # 标准业务训练场景规范（迁移 0007）
└── v1-ai-practice/            # V1.0 AI 对练平台（基线与历史归档，迁移 0001）
```

---

## 一、V2.0 平台升级主线（当前生效）

覆盖统一用户中心（IAM）、LMS 学习系统、商业化与支付、混合模型网关、多 Agent 编排、自研模型与语音、多人会议、数字人及数据分析（迁移脚本 `0002` ~ `0006`）。

| 文档 | 核心内容 | 状态 |
| :--- | :--- | :--- |
| [PRD-V2.0.md](./v2-platform/PRD-V2.0.md) | V2.0 产品需求、混合自研架构、分域库表设计与开发计划 | 生效中 |
| [V2-PHASE0-AUDIT.md](./v2-platform/V2-PHASE0-AUDIT.md) | Phase 0 资产盘点报告（TASK-200 ~ TASK-205） | 已完成 |
| [V2-GAP-AND-MIGRATION.md](./v2-platform/V2-GAP-AND-MIGRATION.md) | V1 → V2 功能差异矩阵、零破坏性迁移与待拍板清单（TASK-206 ~ 207） | 已完成 |
| [V2-DEPLOYMENT-AND-RUNBOOK.md](./v2-platform/V2-DEPLOYMENT-AND-RUNBOOK.md) | V2.0 混合部署拓扑、环境变量、迁移回滚与生产运维手册 | 生效中 |
| [V2-FINAL-ACCEPTANCE-REPORT.md](./v2-platform/V2-FINAL-ACCEPTANCE-REPORT.md) | M0 ~ M6 里程碑最终验收矩阵、性能压测与上线前外部资源待确认项 | 已验收 |

---

## 二、V2.0 AI 智能课程与训练营平台（`HX-AI-V2-COURSE-001`）

覆盖模块化课程体系、10 类教学活动引擎、题库/游戏/素材/作业/测评/成果档案、课程运营后台（`apps/hxxt-course-admin`）及首门标准课程《职场述职汇报能力训练营》（迁移脚本 `0008` ~ `0010`）。

| 文档 | 核心内容 | 状态 |
| :--- | :--- | :--- |
| [COURSE-REPORT-001-DESIGN.md](./v2-course-platform/COURSE-REPORT-001-DESIGN.md) | 《职场述职汇报能力训练营》课程产品设计方案（8 模块结构与训练闭环） | 生效中 |
| [V2-COURSE-API-AND-DEPLOY.md](./v2-course-platform/V2-COURSE-API-AND-DEPLOY.md) | `/api/v2/edu/*` 接口清单、迁移说明与首门课程初始化手册 | 生效中 |
| [V2-COURSE-ACCEPTANCE-REPORT.md](./v2-course-platform/V2-COURSE-ACCEPTANCE-REPORT.md) | TASK-301 ~ TASK-316 交付矩阵、自动化测试证据与外部 GPU/真机依赖说明 | 已验收 |

---

## 三、V2.0 视频与数字人对练专项

聚焦实时音视频基础设施（LiveKit）、Agent Runtime、Voice Agent（已接入百炼 `qwen-audio-3.1-tts-plus`）、Avatar Engine、实时音画同步及前端视频对练落地。

| 文档 | 核心内容 | 状态 |
| :--- | :--- | :--- |
| [TASK-PLAN.md](./v2-video-avatar/TASK-PLAN.md) | V2.0 视频与数字人对练系统 Agent AI 开发任务书（TASK-A ~ TASK-J） | 进行中 |
| [AUDIT-REPORT.md](./v2-video-avatar/AUDIT-REPORT.md) | TASK-A 项目现状、服务模块及本机 Python/GPU 硬件审计报告 | 已完成 |

---

## 四、品牌数字人 IP 视觉规范

| 资源 | 核心内容 | 状态 |
| :--- | :--- | :--- |
| [BRAND-IP-VISUAL-GUIDELINES-V1.0.md](./brand-ip/BRAND-IP-VISUAL-GUIDELINES-V1.0.md) | 汇贤学堂 AI 品牌数字人 IP（智学牛）视觉、比例、配色与服装规范 V1.0 | 生效中 |
| [266af79550c072c14e98be1c894be216.png](./brand-ip/266af79550c072c14e98be1c894be216.png) | 品牌数字人 IP 参考形象原图 | 参考物料 |

---

## 五、标准业务训练场景

| 文档 | 核心内容 | 适用版本 |
| :--- | :--- | :--- |
| [v2-performance-review.md](./scenarios/v2-performance-review.md) | V2.0 标准训练场景：述职对练（角色、难度、6 阶段流程与七维评分） | V2.0（推荐） |
| [v1-performance-review.md](./scenarios/v1-performance-review.md) | AI 对练场景：述职汇报（初版场景定义与评估报告规范） | V1.0（归档） |

---

## 六、V1.0 AI 对练平台（基线与历史归档）

记录 V1.0 文字 SSE 对练、Dify 5 维评分、基础实时语音及 ThinkPHP 存量对接的完整基线（迁移脚本 `0001`）。

| 分类 | 文档 | 说明 |
| :--- | :--- | :--- |
| **需求与规划** | [PRD.md](./v1-ai-practice/PRD.md) | V1.0 完整 PRD、技术架构、库表设计与任务清单 |
| | [DEVELOPMENT-PLAN.md](./v1-ai-practice/DEVELOPMENT-PLAN.md) | 开发实施计划 |
| | [implementation-plan.md](./v1-ai-practice/implementation-plan.md) | TASK-001 ~ TASK-014 依赖与分阶段路线 |
| | [TASK-TRACKER.md](./v1-ai-practice/TASK-TRACKER.md) | V1.0 任务跟踪表（DONE / REVIEW 状态） |
| **前期审计** | [project-audit.md](./v1-ai-practice/project-audit.md) | TASK-000 项目扫描与架构审计报告 |
| | [existing-api-map.md](./v1-ai-practice/existing-api-map.md) | ThinkPHP 存量 API、域名与 Token 认证映射 |
| | [database-conventions.md](./v1-ai-practice/database-conventions.md) | MySQL 存量 `eb_*` 规范与增量设计对齐 |
| **技术设计** | [ARCHITECTURE.md](./v1-ai-practice/ARCHITECTURE.md) | V1.0 分层架构与核心原则 |
| | [API.md](./v1-ai-practice/API.md) | ThinkPHP 业务 API 与 `ai-practice` 内部 API |
| | [DATABASE.md](./v1-ai-practice/DATABASE.md) | `ai_practice_*` 增量表清单与迁移说明 |
| **运行与交付** | [QUICKSTART.md](./v1-ai-practice/QUICKSTART.md) | 本地与 Docker Compose 快速启动指南 |
| | [DEPLOYMENT.md](./v1-ai-practice/DEPLOYMENT.md) | 部署清单、上线步骤与回滚方案 |
| | [SECURITY.md](./v1-ai-practice/SECURITY.md) | 安全规范与检查清单 |
| | [TEST-PLAN.md](./v1-ai-practice/TEST-PLAN.md) | 自动化测试结果与真机人工验收项 |

---

## 七、服务端与各应用端文档入口

### 后端微服务（`services/`）
- [services/ai-practice/README.md](../services/ai-practice/README.md) — AI 对练与 V2.0 平台核心服务（Fastify + TypeScript，22 个业务模块）
- [services/avatar-engine/README.md](../services/avatar-engine/README.md) — Python 数字人驱动与本地兜底推理服务（端口 `3200`）
- [services/livekit-agent/README.md](../services/livekit-agent/README.md) — LiveKit 实时语音对练 Agent Worker

### 客户端与后台应用（`apps/`）
- [apps/hxxt-harmonyos/README.md](../apps/hxxt-harmonyos/README.md) — 鸿蒙 / H5 / App 端（uni-app Vue 3 + Vite，AI 对练与课程主前端），另有 [docs/overview.md](../apps/hxxt-harmonyos/docs/overview.md) 与 [AGENTS.md](../apps/hxxt-harmonyos/AGENTS.md)
- [apps/hxxt-course-admin/README.md](../apps/hxxt-course-admin/README.md) — V2.0 课程运营管理后台（Vue 3 + TypeScript + Vite，端口 `5175`）
- [apps/hxxt-mobile/README.md](../apps/hxxt-mobile/README.md) — 移动端（uni-app Vue 2），另有 [docs/overview.md](../apps/hxxt-mobile/docs/overview.md)
- [apps/hxxt-pc/README.md](../apps/hxxt-pc/README.md) — PC 新版（Vue CLI + uni-app），另有 [docs/README.md](../apps/hxxt-pc/docs/README.md)
- [apps/hxxt-pc-dev/README.md](../apps/hxxt-pc-dev/README.md) — PC 旧版（uni-app + uView UI）
- [apps/hxxt-app-view/README.md](../apps/hxxt-app-view/README.md) — Web 预览端
- [apps/OpenMAIC/README-zh.md](../apps/OpenMAIC/README-zh.md) — OpenMAIC 多智能体互动课堂参考项目
- `apps/hxxt-admin/` — 汇贤学堂 ThinkPHP 后台与存量业务 API（含 `application/api/controller/Practice.php`）
- `apps/huixianxt_harmonyos/` — 原生鸿蒙 ArkTS / DevEco Studio 工程
