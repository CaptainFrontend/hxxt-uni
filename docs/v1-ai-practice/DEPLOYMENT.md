# 汇贤学堂 AI 对练平台 — 部署与运维文档 (`DEPLOYMENT.md`)

## 1. 部署清单

- 编排文件：[docker-compose.ai-practice.yml](file:///f:/project/hxxt-uni/docker-compose.ai-practice.yml)
- 环境变量模板：[.env.ai-practice.example](file:///f:/project/hxxt-uni/.env.ai-practice.example)
- 服务镜像：
  - `services/ai-practice/Dockerfile`
  - `services/livekit-agent/Dockerfile`

## 2. 上线步骤

1. 复制 `.env.ai-practice.example` 为 `.env.ai-practice` 并填入真实密钥（严禁提交至 Git）。
2. 在测试库与生产库依次执行增量迁移：
   ```bash
   pnpm --dir services/ai-practice run migrate:up
   ```
3. 启动容器组：
   ```bash
   docker compose -f docker-compose.ai-practice.yml up -d --build
   ```
4. 验证健康检查：`GET http://127.0.0.1:3100/health` 返回 `code: 0`、`status: "healthy"`。

## 3. 回滚方案

- 容器回滚：切换至上一版本镜像 tag 后重启 `ai-practice` 与 `livekit-agent`。
- 数据库回滚（仅限尚未产生正式数据时）：`pnpm --dir services/ai-practice run migrate:down`。
