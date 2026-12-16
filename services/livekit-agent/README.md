# 汇贤学堂 LiveKit 实时语音 Agent Worker (`services/livekit-agent`)

基于 Node.js + TypeScript 的实时语音对练 Worker 服务，用于承接 LiveKit 房间语音会话生命周期、用户语音打断（`AbortController` 取消当前 TTS/LLM 播放流）以及将语音轮次转录实时同步回 `services/ai-practice`。

> 相关架构与部署文档请参见 [../../docs/v1-ai-practice/QUICKSTART.md](../../docs/v1-ai-practice/QUICKSTART.md) 与 [../../docs/v2-video-avatar/TASK-PLAN.md](../../docs/v2-video-avatar/TASK-PLAN.md)。

---

## 目录结构

```text
services/livekit-agent/
├── src/
│   ├── agent.ts                 # Worker 启动入口与桥接实例工厂
│   └── voice-session-bridge.ts  # 语音会话桥接器（打断控制 + 转录同步）
├── dist/                        # TypeScript 编译产物
├── Dockerfile
├── tsconfig.json
└── package.json
```

---

## 环境变量

| 变量名 | 必填 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `AI_PRACTICE_BASE_URL` | 否 | `http://127.0.0.1:3100` | `services/ai-practice` 服务地址 |
| `INTERNAL_SERVICE_SECRET` | **是** | — | 调用 `/internal/practice/voice/transcript` 的内部鉴权密钥（`x-service-secret`） |
| `LIVEKIT_AGENT_AUTOSTART` | 否 | `false` | 设为 `true` 时在进程启动时自动初始化 Worker Bridge |

---

## 常用命令

```bash
pnpm install
pnpm run typecheck      # TypeScript 类型检查
pnpm run build          # 编译至 dist/
pnpm run start          # 运行 dist/agent.js
```
