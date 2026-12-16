# 汇贤学堂 AI 对练平台 — 安全规范与检查清单 (`SECURITY.md`)

1. **密钥隔离**：模型 API Key、Dify Key、LiveKit Secret、内部服务密钥 `INTERNAL_SERVICE_SECRET` 仅通过环境变量注入，前端无任何长期密钥。
2. **内部服务鉴权**：`/internal/*` 接口强制通过 `timingSafeEqual` 校验 `x-service-secret`。
3. **用户数据隔离**：ThinkPHP 与 `ai-practice` 所有会话、消息、语音凭证与评分查询均强制按 `user_id` 过滤，禁止跨用户访问。
4. **LiveKit 房间授权**：Token 仅授予当前会话 `practice_{session_no}` 房间权限，有效期限制为 60–1800 秒（默认 600 秒），已结束会话拒绝签发。
5. **日志脱敏**：Pino 日志自动脱敏 `authorization`、`x-service-secret`、`apiKey`、`token`、`password`。
6. **限流保护**：提供滑动窗口限流器 `SlidingWindowRateLimiter` 防止高频刷接口。
