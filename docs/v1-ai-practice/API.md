# 汇贤学堂 AI 对练平台 — 接口文档 (`API.md`)

## 1. ThinkPHP 业务 API（`apps/hxxt-admin/application/api/controller/Practice.php`）

认证方式：`Authorization` Header（复用 `AuthController` + `User::getActiveUid()`）。

| 路由 | 方法 | 说明 |
| :--- | :--- | :--- |
| `/practice/courses` | GET | 课程分页列表（支持分类、难度、关键词） |
| `/practice/courseDetail` | GET | 课程详情及关联场景 |
| `/practice/roles` | GET | AI 角色列表 |
| `/practice/roleDetail` | GET | AI 角色详情 |
| `/practice/scenarios` | GET | 场景列表 |
| `/practice/scenarioDetail` | GET | 场景详情及绑定角色 |
| `/practice/sessionCreate` | POST | 创建对练会话（校验课程上架状态） |
| `/practice/sessionDetail` | GET | 会话详情（校验用户归属） |
| `/practice/sessionMessages` | GET | 会话有序消息记录 |
| `/practice/sessionHistory` | GET | 用户历史对练分页列表 |
| `/practice/sessionFinish` | POST | 幂等结束对练 |
| `/practice/sessionToken` | POST | 获取短期 LiveKit 房间凭证 |
| `/practice/sessionVoiceRefreshToken` | POST | 刷新 LiveKit 房间凭证 |
| `/practice/evaluationReport` | GET | 查询单次训练评分报告 |
| `/practice/evaluationHistory` | GET | 历史评分报告列表 |
| `/practice/evaluationRetry` | POST | 失败评分幂等重试 |

## 2. `ai-practice` 内部服务 API（需 `x-service-secret` 鉴权）

| 路由 | 方法 | 说明 |
| :--- | :--- | :--- |
| `/health` | GET | 服务健康检查（无需鉴权） |
| `/internal/practice/chat/stream` | POST | SSE 流式文字对话 |
| `/internal/practice/evaluation/run` | POST | 触发 Dify 评分与 Schema/证据校验 |
| `/internal/practice/voice/token` | POST | 签发 LiveKit 房间 HS256 JWT |
| `/internal/practice/voice/transcript` | POST | 同步语音转录至统一消息表 |
| `/internal/practice/usage/record` | POST | 幂等记录模型用量与估算费用 |
| `/internal/practice/usage/session/:sessionId` | GET | 查询单次会话成本汇总 |
