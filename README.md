# 汇贤学堂统一工作区 (`hxxt`)

采用**混合 Workspace 模式**管理汇贤学堂多端应用、AI 对练与课程平台微服务及项目文档：各子项目位于 `apps/` 与 `services/` 下，保留独立的 `.git` 仓库与各自的依赖目录（`node_modules` / `vendor` / `oh_modules`）。

> 📚 **全项目架构、需求、审计与运维文档总索引**：请查看 [docs/README.md](./docs/README.md)。

---

## 目录总览

```text
hxxt-uni/
├── apps/                        # 9 个客户端、运营后台与 ThinkPHP 存量服务端
├── services/                    # 3 个 AI 对练、数字人引擎与语音核心微服务
├── docs/                        # 统一文档中心（见 docs/README.md）
├── docker-compose.ai-practice.yml
├── docker-compose.video-avatar.yml
├── .env.ai-practice.example
└── .env.video-avatar.example
```

---

## 应用清单（`apps/`）

| 目录 | 定位 | 技术栈 / 包管理 | Git 仓库 / 分支 | 文档入口 |
| :--- | :--- | :--- | :--- | :--- |
| `apps/hxxt-harmonyos` | 鸿蒙 / H5 / App 端（AI 对练与课程主前端） | uni-app + Vue 3 + Vite (`pnpm`) | `harmonyos-app` | [README](./apps/hxxt-harmonyos/README.md) · [Overview](./apps/hxxt-harmonyos/docs/overview.md) |
| `apps/hxxt-course-admin` | V2.0 课程运营管理后台（默认 `:5175`） | Vue 3 + TypeScript + Vite (`pnpm`) | — | [README](./apps/hxxt-course-admin/README.md) |
| `apps/huixianxt_harmonyos` | 原生鸿蒙工程 | ArkTS + Hvigor (DevEco Studio) | — | — |
| `apps/hxxt-mobile` | 移动端 | uni-app + Vue 2 + uView UI | `hxxt_uni.git` (`dev`) | [README](./apps/hxxt-mobile/README.md) · [Overview](./apps/hxxt-mobile/docs/overview.md) |
| `apps/hxxt-pc` | PC 新版 | Vue CLI + uni-app (`npm`) | `hxxt_pc.git` (`refactor/vue-cli`) | [README](./apps/hxxt-pc/README.md) · [Docs](./apps/hxxt-pc/docs/README.md) |
| `apps/hxxt-pc-dev` | PC 旧版 | uni-app + uView UI (`npm` / HBuilderX) | `hxxt_pc.git` (`dev`) | [README](./apps/hxxt-pc-dev/README.md) |
| `apps/hxxt-app-view` | Web 预览端 | uni-app (HBuilderX) | `hxxt-app-web.git` (`main`) | [README](./apps/hxxt-app-view/README.md) |
| `apps/hxxt-admin` | 后台管理与存量业务 API | ThinkPHP (PHP + `composer`) | `hxxt_pd.git` (`yzh`) | — |
| `apps/OpenMAIC` | 多智能体互动课堂参考项目 | Next.js / TypeScript | `OpenMAIC.git` (`main`) | [README-zh](./apps/OpenMAIC/README-zh.md) |

---

## 后端服务清单（`services/`）

| 目录 | 定位 | 技术栈 | 文档入口 |
| :--- | :--- | :--- | :--- |
| `services/ai-practice` | AI 对练与 V2.0 平台核心服务（IAM / LMS / 课程引擎 / 商业化 / 模型网关 / 多 Agent / 视频对练 / 数据分析） | Node.js + Fastify + TypeScript (`pnpm`) | [README](./services/ai-practice/README.md) |
| `services/avatar-engine` | 数字人驱动与 GPU 监控 / 本地兜底 TTS 服务（默认 `:3200`） | Python 3.11 HTTP Server | [README](./services/avatar-engine/README.md) |
| `services/livekit-agent` | LiveKit 实时语音对练 Agent Worker（语音轮次同步与打断桥接） | Node.js + TypeScript (`pnpm`) | [README](./services/livekit-agent/README.md) |

---

## 常用操作

### 启动 AI 对练与课程平台服务（本地开发）
```bash
# 1. 执行数据库增量迁移（0001 ~ 0010）
pnpm --dir services/ai-practice run migrate:status
pnpm --dir services/ai-practice run migrate:up

# 2. 幂等初始化首门标准课程《职场述职汇报能力训练营》(COURSE-REPORT-001)
pnpm --dir services/ai-practice run seed:course-report

# 3. 启动核心服务（默认监听 3100）
pnpm --dir services/ai-practice run dev

# 4. 启动数字人引擎服务（默认监听 3200）
python -m app.server   # 在 services/avatar-engine 目录下执行

# 5. 启动 LiveKit 语音 Worker
pnpm --dir services/livekit-agent run build
pnpm --dir services/livekit-agent run start
```

### Docker Compose 一键启动基础设施
```bash
# V1/V2 AI 对练基础编排
docker compose -f docker-compose.ai-practice.yml up -d

# V2.0 视频与数字人专项（LiveKit + Avatar Engine）
docker compose -f docker-compose.video-avatar.yml up -d
```

### 启动前端应用
```bash
# 鸿蒙 / H5 端（Vue 3 + Vite）
pnpm --dir apps/hxxt-harmonyos run dev:h5
pnpm --dir apps/hxxt-harmonyos run dev:harmony

# V2.0 课程运营管理后台（默认监听 5175）
pnpm --dir apps/hxxt-course-admin run dev

# PC 新版
npm --prefix apps/hxxt-pc run dev:h5
```

> 详细环境配置、V2.0 部署与回滚步骤请参见 [V2.0 生产部署与运维手册](./docs/v2-platform/V2-DEPLOYMENT-AND-RUNBOOK.md)、[V2.0 课程平台 API 与部署手册](./docs/v2-course-platform/V2-COURSE-API-AND-DEPLOY.md) 与 [V1.0 快速启动指导](./docs/v1-ai-practice/QUICKSTART.md)。
