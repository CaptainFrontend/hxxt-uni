# 汇贤学堂 AI 对练平台 — 项目扫描与架构审计报告 (`TASK-000`)

> **扫描日期**：2026-12-08  
> **扫描范围**：`f:\project\hxxt-uni` 工作区及 `apps/` 下的前端与 ThinkPHP 后端工程（只读扫描，未修改任何业务代码）

---

## 1. 现有项目真实目录结构

当前工作区位于 `f:\project\hxxt-uni\`，采用混合 Workspace 模式管理多端工程，真实目录结构如下：

```text
f:\project\hxxt-uni\
├── hxxt.code-workspace                      # IDE 多端工作区配置（注：内含旧路径，待同步）
├── package.json                             # 聚合脚本（注：仍指向旧相对路径，待同步）
├── README.md                                # 多端仓库说明
├── docs\
│   ├── ai-practice\
│   │   └── PRD.md                           # 汇贤学堂 AI 对练平台 PRD
│   ├── project-audit.md                     # 本审计报告
│   ├── implementation-plan.md               # 实施规划与任务依赖
│   ├── existing-api-map.md                  # 现有 API 与认证映射
│   └── database-conventions.md              # 现有数据库规范与增量对齐说明
└── apps\
    ├── hxxt-harmonyos\                      # 【主推荐复用】UniApp + Vue 3.4 + Pinia + Vite（H5/Android/HarmonyOS）
    │   ├── api\                             # 接口模块（含 ai.js, user.js, special.js, login.js 等）
    │   ├── components\                      # 业务与基础组件（含 AiViewBox, CourseList, ZAudio, XgPlayer 等）
    │   ├── config\config.js                 # 环境域名配置（api.huixianxt.com / api.hxqxt.com / wss / oss）
    │   ├── stores\                          # Pinia 状态管理（user.js, app.js, audio.js）
    │   ├── utils\                           # request.js, auth.js, websocket.js（LiveSocket）
    │   ├── pages.json                       # 路由与 easycom（uview-next）配置
    │   └── package.json                     # vue ^3.4.21, pinia ^2.1.7, HBuilderX CLI 脚本
    ├── huixianxt_harmonyos\                 # 鸿蒙原生工程外壳（DevEco Studio / hvigor / ArkTS）
    ├── hxxt-admin\                          # 【主后端】ThinkPHP 5.0 服务端与管理后台
    │   ├── composer.json                    # topthink/framework ~5.0.0, php-jwt 6.0, think-migration, think-queue
    │   ├── application\
    │   │   ├── route.php                    # 子域名路由（api / ai / admin / pc / h5 / live）
    │   │   ├── database.php                 # MySQL 配置（prefix: eb_, charset: utf8）
    │   │   ├── config.php                   # 缓存配置（File + Redis 127.0.0.1:6379）
    │   │   ├── api\                         # 学员端接口模块（AuthController, Agent, Ai, Special 等）
    │   │   ├── ai\                          # AI 子域名模块（Deepseek.php 对话逻辑）
    │   │   ├── common\service\AI\           # QwenService.php（通义千问 DashScope 封装）
    │   │   └── admin\                       # 管理后台模块
    │   └── database\migrations\             # Phinx 迁移目录（think-migration）
    ├── hxxt-mobile\                         # 旧版移动端（UniApp + Vue 2 + uview-ui）
    ├── hxxt-pc\                             # PC 新版（Vue CLI + UniApp + Vue 2 + Vuex）
    ├── hxxt-pc-dev\                         # PC 旧版（Vue 2 + uview-ui）
    ├── hxxt-app-view\                       # Web 预览端
    └── OpenMAIC\                            # 独立 Next.js + TypeScript 教学项目（含 Dockerfile/compose 参考）
```

---

## 2. 技术栈与本地环境核实

| 维度 | 实际情况（文件依据） | 本地环境检测 |
| :--- | :--- | :--- |
| **推荐前端基线** | `apps/hxxt-harmonyos`：UniApp + Vue `^3.4.21` + Pinia `^2.1.7` + Vite + `uview-next` | `Node v24.15.0`、`pnpm 12.11.2` |
| **鸿蒙原生外壳** | `apps/huixianxt_harmonyos`：DevEco Studio / hvigor 原生工程壳 | 需实机/模拟器验证 WebRTC |
| **其他前端端** | `apps/hxxt-mobile` / `apps/hxxt-pc` / `apps/hxxt-pc-dev` 为 Vue 2 + `uview-ui` | — |
| **后端基线** | `apps/hxxt-admin`：ThinkPHP `~5.0.0`，PHP `>=7.0`（`platform.php: 7.4.33`） | `PHP 7.4.3` |
| **数据库与缓存** | MySQL（前缀 `eb_`，默认 `utf8`）+ Redis（`127.0.0.1:6379`，用于 Token/会话校验） | 需确认远程/本地实例连接 |
| **容器与编排** | `hxxt-admin` 与 `hxxt-harmonyos` 均无 `Dockerfile`（仅 `apps/OpenMAIC` 有 Docker 示例） | `Docker 29.10.1` 已安装 |

---

## 3. 可以复用的现有模块

### 前端（`apps/hxxt-harmonyos`）
- **网络与鉴权**：`utils/request.js`（统一 `Authorization` 注入、响应头/体双通道 Token 自动续期、401 互斥防抖）、`utils/auth.js`（多端登录分流 `locationHref`）。
- **状态管理**：`stores/user.js`（Pinia 用户信息与 Token 单一可信源）、`stores/audio.js`（音频状态）、`stores/app.js`。
- **组件与工具**：`uni_modules/uview-next`（`u-*` UI 组件库）、`components/Empty/Empty.vue`、`components/Tabs/Tabs.vue`、`components/uniapp-zaudio/ZAudio.vue`、`utils/websocket.js`（`LiveSocket` 重连与心跳参考）。
- **环境配置**：`config/config.js`（已区分 `production`/`development`，含 `ApiUrl`、`socketUrl` 与 `ossUrl`）。

### 后端（`apps/hxxt-admin`）
- **认证体系**：`app\api\controller\AuthController`、`app\api\model\user\User::getActiveUid()`（JWT + `eb_user_login_record` + Redis 多端登录校验）。
- **课程基础表**：`app\api\model\special\Special`（`eb_special` 表）。
- **AI 参考实现**：`app\ai\controller\Deepseek`（现有 DeepSeek 对话入口）与 `app\common\service\AI\QwenService`。
- **基础能力**：阿里云 OSS 服务（`app\common\service\Oss`）、队列（`topthink/think-queue`）、数据迁移（`topthink/think-migration`）。

---

## 4. Dify、LiveKit 与部署现状

- **Dify**：在 `apps/hxxt-admin` 与 `apps/hxxt-harmonyos` 代码中**未发现任何 Dify API 调用或部署配置**，需作为独立基础设施新建与对接。
- **LiveKit**：在现有代码中**未发现 LiveKit Server / Agent / WebRTC SDK 集成**，现有实时能力仅限于直播间 Workerman WebSocket（`LiveSocket`）与阿里云直播。
- **Docker 部署**：ThinkPHP 与 UniApp 当前均未容器化，新增的 `services/ai-practice`、LiveKit、Dify 需独立编写 `Dockerfile` 与 `docker-compose.yml`。

---

## 5. 与 `PRD.md` 的冲突与已发现技术风险

| 编号 | 冲突 / 风险点 | 影响范围 | 建议处理方案 |
| :--- | :--- | :--- | :--- |
| **C-01** | **根目录配置与 `apps/` 路径未同步**：根目录 `hxxt.code-workspace` 与 `package.json` 仍指向 `./hxxt-uni`、`./hxxt-admin` 等旧目录，实际源码已在 `apps/hxxt-*` 下 | 根目录聚合脚本与新增服务目录定位 | 明确将新增 `services/ai-practice` 建在 `f:\project\hxxt-uni\services\ai-practice`，并按需同步根目录脚本（不破坏子项目本身）。 |
| **C-02** | **前端技术栈断层**：`PRD.md` 要求 `UniApp + Vue3 + TypeScript`，但 `apps/hxxt-harmonyos` 虽为 Vue3+Vite+Pinia，却**未启用 TypeScript**（无 `tsconfig.json`，全量 `.js`）；`hxxt-mobile` / `hxxt-pc` 为 **Vue 2** | 前端开发规范、页面复用范围 | 1) 以 `apps/hxxt-harmonyos` 作为第一阶段 H5/Android/HarmonyOS 主阵地；2) 在 `hxxt-harmonyos` 增量引入 `tsconfig.json` 支持新增 AI 对练模块使用 TS（不重构旧 JS 文件）；3) Vue 2 端若需同步需另行评估。 |
| **C-03** | **UI 组件库差异**：`apps/hxxt-harmonyos` 使用 `uview-next`（`u-*`），非其他标准库 | 前端页面组件开发 | 严格遵循 `PRD 7.3` 约束，复用 `uview-next` 及项目现有组件，不额外引入冲突 UI 库。 |
| **C-04** | **数据库命名与字符集冲突**：ThinkPHP 使用 `eb_` 前缀、`utf8`（非 `utf8mb4`）、`int(11)` 主键、Unix 时间戳 `add_time`、`is_del` 软删除；`PRD.md` 建议无前缀 `ai_practice_*`、`bigint`、`datetime`、`deleted_at` | SQL 迁移脚本、ORM 映射、Emoji/长文本存储 | 确认表名是否统一加 `eb_` 前缀；AI 文本/消息表**必须显式指定 `CHARSET=utf8mb4`**，避免大模型输出 Emoji 报错；`user_id` 兼容现有 `eb_user.uid`（`int(11)`）。 |
| **C-05** | **认证 Header 大小写与前缀差异**：`hxxt-harmonyos/utils/request.js` 普通请求传裸 Token（无 `Bearer `），`uploadFile` 传 `'bearer '`；ThinkPHP `User::getActiveUid()` 使用 `str_replace('bearer ', '', ...)` 仅去除小写 `bearer ` | AI 服务独立鉴权或 ThinkPHP 转发鉴权 | ThinkPHP 内部或 Node 服务解析 Token 时，需同时兼容 `Bearer `、`bearer ` 与无前缀 Token；内部服务间调用须使用独立服务密钥，不可直接暴露用户 JWT 或跳过校验。 |
| **R-01** | **源码硬编码密钥安全隐患**：`QwenService.php` 中硬编码了阿里云百炼 `apiKey` | 安全合规 | 不得复用该硬编码写法；新服务严格从环境变量读取密钥，并建议轮换旧密钥。 |
| **R-02** | **ThinkPHP 5.0 与 PHP 7.4 流式/并发瓶颈**：ThinkPHP 5.0 同步阻塞架构不适合承载长连接 SSE 与 WebRTC | 性能与稳定性 | 严格遵守 `PRD 2.3` 原则：SSE 流式对话与 LiveKit 语音由独立 `Node.js + TypeScript` 服务承担，ThinkPHP 仅负责业务鉴权、Session 登记与数据查询。 |
| **R-03** | **HarmonyOS / Android WebRTC 兼容性未知**：`hxxt-harmonyos` 端尚未集成 LiveKit Client SDK，鸿蒙原生音频采集与 WebRTC 生命周期存在不确定性 | `TASK-010` 实时语音多端交付 | 在 `TASK-008` / `TASK-010` 之前先做最小技术 Spike 验证 HarmonyOS / Android 的 `livekit-client` 与麦克风权限行为。 |

---

## 6. 待确认事项（需决策后进入 TASK-001）

1. **数据库表前缀**：AI 对练新表是采用 `eb_ai_practice_*`（与现有 `eb_*` 一致）还是严格按 PRD 使用 `ai_practice_*`？
2. **目标上线前端范围**：MVP 首期是仅接入 `apps/hxxt-harmonyos`（覆盖 H5 / Android / HarmonyOS），还是同时需要兼容 Vue 2 的 `apps/hxxt-mobile` / `apps/hxxt-pc`？
3. **外部基础设施就绪度**：Dify 实例、LiveKit Server、云端 LLM/ASR/TTS 账号与测试 MySQL/Redis 实例是否已准备就绪？
