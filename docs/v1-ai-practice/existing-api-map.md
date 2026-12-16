# 现有 API 与认证机制映射表 (`existing-api-map.md`)

> **依据来源**：`f:\project\hxxt-uni\apps\hxxt-harmonyos` 与 `f:\project\hxxt-uni\apps\hxxt-admin` 实际源码

---

## 1. 域名与路由结构

### 前端环境配置（`apps/hxxt-harmonyos/config/config.js`）
- **开发环境**：
  - `ApiUrl`: `http://api.hxqxt.com`
  - `socketUrl`: `ws://api.hxqxt.com:30014`
- **生产环境**：
  - `ApiUrl`: `https://api.huixianxt.com`
  - `socketUrl`: `wss://api.huixianxt.com/wss:30014`
  - `ossUrl`: `https://livehxxt-bj.oss-cn-beijing.aliyuncs.com/hxxt/h5/`

### ThinkPHP 子域名路由（`apps/hxxt-admin/application/route.php`）
| 子域名 | 对应 ThinkPHP 模块 | 用途 |
| :--- | :--- | :--- |
| `api.*` | `application/api` | 学员端主业务 API |
| `ai.*` | `application/ai` | 独立 AI 对话模块（Deepseek） |
| `admin.*` | `application/admin` | 后台管理端 |
| `pc.*` | `application/web` | PC Web 端 |
| `h5.*` | `application/jump` | H5 跳转模块 |
| `live.*` | `application/live` | 直播模块 |

---

## 2. 认证与鉴权机制

### Token 传递与续期（`apps/hxxt-harmonyos/utils/request.js`）
- **存储 Key**：`uni.getStorageSync('Authorization')`
- **普通请求头**：`Authorization: <token>`（当前未加 `Bearer ` 前缀）
- **文件上传请求头**：`Authorization: 'bearer ' + <token>`（小写 `bearer `）
- **双通道自动续期**：响应拦截器同时检查 `res.header.Authorization` 与响应体 `data.jwt_str` / `data.token`，若存在则自动覆盖本地存储。
- **401 处理**：内置 1500ms 并发互斥锁 `isHandling401`，触发 `auth.logout()` 与 `locationHref()` 登录分流。

### 服务端校验（`apps/hxxt-admin/application/api/model/user/User.php::getActiveUid()`）
1. 读取 `$header['authorization']`，执行 `str_replace('bearer ', '', $header['authorization'])`。
2. 调用 `JWT::decode($token)`（依赖 `firebase/php-jwt: 6.0`）解析出 `$decoded->uid`（**整型 `int`**）。
3. 查询 `eb_user_login_record`（`uid`, `is_del = 0`, `status = 1`）确认存在有效登录会话。
4. 从 Redis（`Cache::store('redis')->get("login_uid_{$uid}_{$record['id']}")`）比对 Token 一致性，实现单/多端踢下线控制。
5. 未通过白名单（`WhiteList()`）且校验失败时，退出并返回未授权异常提示。

---

## 3. 统一响应包装格式

- **标准成功响应**（ThinkPHP `ApiBasic::result`）：
  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "time": 1733560000,
    "data": {}
  }
  ```
- **分页响应**（`this->resultPage($list, 0, $page, $count, '获取成功')`）：包含列表与总数。
- **前端成功码兼容**（`apps/hxxt-harmonyos/utils/request.js`）：`code == 0 || code == 200 || code == 1` 均视为业务成功，其余触发错误提示或 `fail` 回调。

---

## 4. 现有可复用 / 参考接口清单

| 模块 | 前端调用 (`hxxt-harmonyos/api/*.js`) | 后端控制器 (`hxxt-admin/application/...`) | 说明 |
| :--- | :--- | :--- | :--- |
| **DeepSeek 首页** | `api/ai.js` -> `GET /deepseek/index` | `ai/controller/Deepseek::index` | 获取或创建 `chat_id` 及历史消息列表 |
| **DeepSeek 对话** | `api/ai.js` -> `POST /deepseek/chatAi` | `ai/controller/Deepseek::chatAi` | 多轮对话上下文拼接与回复 |
| **课程问答列表** | `api/ai.js` -> `POST /agent/getAgentList` | `api/controller/Agent::getList` | 按 `special_id` + `uid` 分页查询课程问答 |
| **课程问答提问** | `api/ai.js` -> `POST /agent/setAgent` | `api/controller/Agent::setAgent` | 读取 `eb_special.ai_summary` 调用 `QwenService` |
| **AI 字幕/内容** | — | `api/controller/Ai::get_list`, `get_one` | 读取 `AiModel` 字幕数据 |
| **课程列表/详情** | `api/special.js` | `api/controller/Special` 等 | 现有课程体系（`eb_special`） |
| **用户信息** | `api/user.js` | `api/controller/User` | 获取当前登录用户 `uid`、头像、昵称、会员状态 |

---

## 5. 新增 AI 对练接口对接建议

1. **路由挂载**：在 ThinkPHP `api` 模块下新增 `Practice` 控制器群（或 `api/practice/*`），与现有 `/agent/*`、`/special/*` 风格保持一致；若前端统一走 `PRD 6.1` 的 `/practice/*` 路径，需在 `route.php` 增加路由映射。
2. **字段对齐**：响应状态字段建议同时兼容 `msg`（ThinkPHP 原生）与 `message`（PRD 约定），成功码统一使用 `0`。
3. **流式与实时语音分流**：
   - 文字对练 SSE 流式接口（`/internal/practice/chat/stream`）及 LiveKit Worker 由独立 `Node.js` 服务提供，ThinkPHP 负责鉴权、创建 Session、签发短期访问凭证，避免 PHP-FPM 阻塞。
