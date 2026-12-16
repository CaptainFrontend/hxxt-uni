# 汇贤学堂 AI 对练平台 — 项目启动指导 (`QUICKSTART.md`)

本文档用于指导开发与测试人员在本地或测试环境完整启动 **汇贤学堂 AI 对练平台**（包含数据库增量迁移、AI 编排服务、LiveKit 实时语音服务、ThinkPHP 业务后端与 UniApp 学员端）。

---

## 1. 环境前置要求

| 组件 | 最低要求 | 说明 |
| :--- | :--- | :--- |
| **Node.js** | `>= 22.0.0`（推荐 `24.x`） | 运行 `services/ai-practice` 与 `services/livekit-agent` |
| **pnpm** | `>= 10.x` | 依赖管理与脚本执行 |
| **PHP** | `7.4.x` | 运行 `apps/hxxt-admin`（ThinkPHP 5.0） |
| **MySQL** | `5.7+` / `8.0+` | 复用现有业务库，增量创建 `ai_practice_*` 表 |
| **Redis** | `6.x` / `7.x` | 会话状态与 Token 校验 |
| **Docker Desktop** | 最新稳定版（可选） | 一键启动 Redis + LiveKit + AI 服务容器组 |
| **HBuilderX** | 最新正式版 | 运行与调试 `apps/hxxt-harmonyos` 多端应用 |

---

## 2. 第一步：配置环境变量与初始化数据库

### 2.1 配置 `ai-practice` 环境变量
1. 复制模板文件：
   - 源文件：[services/ai-practice/.env.example](file:///f:/project/hxxt-uni/services/ai-practice/.env.example)
   - 目标文件：`services/ai-practice/.env`
2. 填入以下关键配置（严禁将 `.env` 提交到 Git）：
   - **MySQL**：`MYSQL_HOST`、`MYSQL_PORT`、`MYSQL_DATABASE`、`MYSQL_USER`、`MYSQL_PASSWORD`
   - **Redis**：`REDIS_HOST`、`REDIS_PORT`、`REDIS_DB`
   - **内部鉴权密钥**：`INTERNAL_SERVICE_SECRET`（自行设置强随机字符串，需与 ThinkPHP 侧一致）
   - **云端模型 / Dify / LiveKit**：`QWEN_API_KEY`（或 `DEEPSEEK_API_KEY` / `DOUBAO_API_KEY`）、`DIFY_BASE_URL`、`DIFY_SCORING_API_KEY`、`LIVEKIT_URL`、`LIVEKIT_API_KEY`、`LIVEKIT_API_SECRET`

### 2.2 执行数据库增量迁移
仅新增 10 张 `ai_practice_*` 表，**不修改**现有 `eb_*` 业务表：

```powershell
# 查看当前迁移状态
pnpm --dir services/ai-practice run migrate:status

# 执行正向建表迁移（幂等）
pnpm --dir services/ai-practice run migrate:up
```

> 如需在测试库回滚最近一次迁移，可执行：`pnpm --dir services/ai-practice run migrate:down`

---

## 3. 第二步：启动后端与 AI 服务

可根据联调场景选择 **本地直跑** 或 **Docker Compose 一键启动**。

### 方式 A：本地分别启动（推荐文字对练与接口联调）

1. **安装依赖（首次）**：
   ```powershell
   pnpm --dir services/ai-practice install --config.dangerously-allow-all-builds=true
   pnpm --dir services/livekit-agent install --config.dangerously-allow-all-builds=true
   ```
2. **启动 AI 对练核心服务（端口 `3100`）**：
   ```powershell
   # 开发热更新模式
   pnpm --dir services/ai-practice run dev

   # 或构建后生产模式启动
   pnpm --dir services/ai-practice run build
   pnpm --dir services/ai-practice run start
   ```
3. **验证服务健康状态**：
   访问 `http://127.0.0.1:3100/health`，返回如下 JSON 即表示成功：
   ```json
   {
     "code": 0,
     "message": "ok",
     "data": {
       "service": "ai-practice",
       "status": "healthy"
     }
   }
   ```
4. **配置 ThinkPHP 业务后端（`apps/hxxt-admin`）**：
   - 使用本地 Nginx / Apache + PHP 7.4 站点指向 `apps/hxxt-admin`。
   - 在环境变量/配置中补充以下两项，以便 ThinkPHP 调用 `ai-practice` 内部接口：
     - `ai_practice.base_url = http://127.0.0.1:3100`
     - `ai_practice.internal_secret = <与 services/ai-practice/.env 中相同的 INTERNAL_SERVICE_SECRET>`

### 方式 B：Docker Compose 一键启动（包含实时语音 LiveKit）

1. 启动本地 **Docker Desktop**。
2. 复制 [.env.ai-practice.example](file:///f:/project/hxxt-uni/.env.ai-practice.example) 为根目录 `.env.ai-practice` 并填入真实密钥。
3. 构建并后台启动 `redis`、`livekit`、`ai-practice`、`livekit-agent`：
   ```powershell
   docker compose -f docker-compose.ai-practice.yml up -d --build
   ```
4. 查看容器运行状态：
   ```powershell
   docker compose -f docker-compose.ai-practice.yml ps
   ```

---

## 4. 第三步：启动 UniApp 学员端（`apps/hxxt-harmonyos`）

1. 打开 **HBuilderX**，选择 **文件 -> 导入 -> 从本地目录导入**，选中 `f:\project\hxxt-uni\apps\hxxt-harmonyos`。
2. 检查 [apps/hxxt-harmonyos/config/config.js](file:///f:/project/hxxt-uni/apps/hxxt-harmonyos/config/config.js) 中的 `ApiUrl` 是否指向您的本地/测试 ThinkPHP 地址（如 `http://api.hxqxt.com`）。
3. 在 HBuilderX 顶部菜单点击 **运行**：
   - **H5 浏览器调试**：选择 **运行到浏览器**
   - **Android 调试**：选择 **运行到手机或模拟器 -> Android**
   - **HarmonyOS 调试**：选择 **运行到手机或模拟器 -> HarmonyOS**

---

## 5. 第四步：进入对练业务流程

完成登录后，跳转到对练首页路径：

`/pages/practice/index`

完整体验路径：
1. **选课与场景**：`/pages/practice/index` → `/pages/practice/course-list` → `/pages/practice/course-detail`
2. **训练准备**：`/pages/practice/session-prepare`（选择 **文字对练** 或 **实时语音**）
3. **开始对练**：
   - 文字流式对练：`/pages/practice/session-chat`
   - 实时语音对练：`/pages/practice/session-voice`
4. **评分报告与历史**：`/pages/practice/report-detail`、`/pages/practice/history`

---

## 6. 自动化测试与代码质量校验

在提交代码或发版前，建议运行以下校验命令：

```powershell
# ai-practice：类型检查、ESLint、Prettier、Vitest 单元测试、TS 构建
pnpm --dir services/ai-practice run typecheck
pnpm --dir services/ai-practice run lint
pnpm --dir services/ai-practice run format:check
pnpm --dir services/ai-practice test
pnpm --dir services/ai-practice run build

# livekit-agent：类型检查与构建
pnpm --dir services/livekit-agent run typecheck
pnpm --dir services/livekit-agent run build

# ThinkPHP 控制器与模型语法检查
Get-ChildItem -Path apps\hxxt-admin\application\api\model\practice, apps\hxxt-admin\application\api\controller\Practice.php -Filter "*.php" | ForEach-Object { php -l $_.FullName }
```

---

## 7. 常见问题排查

| 问题现象 | 可能原因 | 解决方法 |
| :--- | :--- | :--- |
| `docker compose` 报错无法连接管道 | Docker Desktop 未启动 | 先启动 Docker Desktop 并等待状态变为 Running |
| `migrate:up` 报错拒绝连接 | `.env` 未创建或 MySQL 账密/库名错误 | 确认 `services/ai-practice/.env` 配置且目标库已创建 |
| 语音 Token 接口返回 `50001` | ThinkPHP 未配置内部密钥 | 在 ThinkPHP 环境变量中配置 `ai_practice.internal_secret` |
| HBuilderX CLI 提示项目未找到 | 尚未将 `apps/hxxt-harmonyos` 导入 HBuilderX | 在 HBuilderX GUI 中手动导入该目录一次即可 |
| 语音页面提示麦克风权限失败 | 浏览器非 HTTPS/localhost 或手机未授权 | H5 请使用 `localhost` 或 `https`，移动端需开启录音权限 |
