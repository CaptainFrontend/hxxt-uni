# 汇贤学堂数字人驱动服务 (`services/avatar-engine`)

基于 Python 3.11 HTTP Server 的独立数字人会话与推理适配服务（默认监听 `3200`），提供 MuseTalk / LiveTalking 上游适配器、本机 GPU 显存监控（低于阈值自动降级保护）及本地中文 TTS 兜底接口，与 `services/ai-practice` 协同支撑 V2.0 视频与数字人对练。

> 相关设计、硬件审计与容器编排参见 [../../docs/v2-video-avatar/AUDIT-REPORT.md](../../docs/v2-video-avatar/AUDIT-REPORT.md) 与 [../../docker-compose.video-avatar.yml](../../docker-compose.video-avatar.yml)。

---

## 目录结构

```text
services/avatar-engine/
├── app/
│   ├── server.py         # HTTP 服务入口（默认 0.0.0.0:3200）
│   ├── engine.py         # 数字人预设角色及 MuseTalk / LiveTalking 适配器
│   ├── gpu_monitor.py    # GPU 显存遥测与降级阈值检查
│   └── tts_local.py      # 本地中文 WAV 兜底合成
├── tests/
│   └── test_avatar_engine.py
├── requirements.txt
└── Dockerfile
```

---

## 核心 HTTP 接口

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| `GET` | `/health` | 健康检查与 GPU 状态 |
| `GET` | `/gpu` | GPU 显存遥测数据 |
| `GET` | `/avatars` | 预置数字人角色列表（`avatar_direct_manager` / `avatar_dept_head` / `avatar_review_panel`） |
| `POST` | `/tts` | 本地兜底中文语音合成 |
| `POST` | `/sessions` | 创建数字人会话 |
| `GET` | `/sessions/:id/status` | 查询数字人会话状态 |
| `POST` | `/sessions/:id/audio` | 推入音频分片（PTS 对齐） |
| `POST` | `/sessions/:id/expression` | 驱动面部表情 |
| `POST` | `/sessions/:id/action` | 触发动作指令 |
| `POST` | `/sessions/:id/interrupt` | 实时打断并清空待播队列 |
| `POST` | `/sessions/:id/close` | 关闭数字人会话 |

---

## 环境变量

| 变量名 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `AVATAR_HOST` | `0.0.0.0` | 监听地址 |
| `AVATAR_PORT` | `3200` | 监听端口 |
| `AVATAR_ENGINE_BACKEND` | `musetalk` | 推理后端（`musetalk` / `livetalking`） |
| `MUSETALK_UPSTREAM_URL` | 空 | 生产 GPU 节点 MuseTalk 地址（为空时走本地降级/模拟模式） |
| `LIVETALKING_UPSTREAM_URL` | 空 | 生产 GPU 节点 LiveTalking 地址 |
| `AVATAR_MIN_VRAM_MB` | `8192` | 最低显存阈值（MB） |

---

## 常用命令

```bash
# 本地启动（Python 3.11 标准库即可运行）
python -m app.server

# 运行单元测试
python -m unittest discover -s tests
```
