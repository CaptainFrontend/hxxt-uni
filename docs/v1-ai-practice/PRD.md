# 汇贤学堂 AI 对练平台

## 产品需求文档（PRD）+ 技术架构设计 + 数据库设计 + Agent AI 开发任务清单

**文档版本：** V1.0
**项目名称：** 汇贤学堂 AI Practice
**项目类型：** 企业级 AI 教育培训与智能对练平台
**产品形态：** UniApp 多端应用 + ThinkPHP 业务后端 + AI 对练服务
**开发模式：** Agent AI 协作开发
**目标：** 建设可扩展、可商业化、支持文字和实时语音的 AI 教育培训对练系统。

# 第一部分：项目概述

## 1.1 项目背景

建设汇贤学堂 AI 对练平台，通过 AI 模拟真实教学、培训和沟通场景，让学员与 AI 角色进行多轮交互训练。

系统支持文字和实时语音两种交互模式，AI 根据预设角色、训练场景、教学目标和难度动态调整对话行为。

训练结束后，系统自动分析完整对话，生成结构化评分报告，并根据学员薄弱项推荐后续训练任务。

## 1.2 产品定位

不是普通 AI 聊天工具，而是具备以下能力的教育培训系统：

1. AI 角色模拟。
2. 教学场景模拟。
3. 多轮文字对练。
4. 实时语音对练。
5. 教学行为分析。
6. 自动评分。
7. 训练报告。
8. 个性化复训。

## 1.3 目标用户

| 用户类型   | 主要需求                           |
| ---------- | ---------------------------------- |
| 普通学员   | 选择课程、参与对练、查看报告       |
| 培训教师   | 创建训练任务、查看学员表现         |
| 培训管理员 | 管理课程、角色、场景和评分标准     |
| 平台管理员 | 管理模型、用量、配置和系统运行情况 |

## 1.4 产品目标

MVP 第一阶段实现：

- 完整课程和场景选择流程。
- AI 角色配置。
- 文字多轮对练。
- 实时语音对练。
- 语音与文字统一会话。
- 自动对话记录。
- AI 自动评分。
- 训练报告。
- 历史训练记录。
- 基础模型调用成本统计。

## 1.5 非目标

第一版不开发：

- AI 视频数字人。
- 多人实时语音会议。
- 复杂多 Agent 协作。
- 自研大语言模型。
- 自研语音识别模型。
- 自研语音合成模型。
- 独立用户中心。
- 独立订单支付系统。
- 独立 LMS 系统。

上述能力作为后续扩展，不纳入 MVP 验收。

# 第二部分：技术选型

## 2.1 技术基线

| 技术层      | 采用技术                     | 说明               |
| ----------- | ---------------------------- | ------------------ |
| 移动端      | UniApp + Vue3 + TypeScript   | 复用现有项目       |
| UI          | 项目现有 UI 体系             | 不重复建设 UI 库   |
| 业务后端    | ThinkPHP                     | 复用现有 API       |
| 业务数据库  | MySQL                        | 现有数据库增量扩展 |
| 缓存        | Redis                        | 会话状态、限流     |
| AI 编排服务 | Node.js + TypeScript         | 独立服务           |
| 实时语音    | LiveKit Agents               | 实时语音 Agent     |
| 音视频通信  | WebRTC                       | 实时音频传输       |
| AI 工作流   | Dify                         | 评分、报告、知识库 |
| LLM         | Qwen / 豆包 / DeepSeek / GLM | 云端模型           |
| ASR         | 云端语音识别 API             | 语音转文字         |
| TTS         | 云端语音合成 API             | AI 语音输出        |
| 文件存储    | 阿里云 OSS 或 S3 兼容存储    | 音频、报告文件     |
| AI 观测     | Langfuse                     | 模型调用和费用追踪 |
| 部署        | Docker                       | 独立服务部署       |

## 2.2 开源项目

### LiveKit Agents

GitHub：https://github.com/livekit/agents

用途：

- 实时语音 Agent。
- 语音轮次管理。
- WebRTC 通信。
- 实时音频处理。
- Agent 生命周期管理。

### LiveKit Node Starter

GitHub：https://github.com/livekit-examples/agent-starter-node

用途：

- Node.js 服务端启动模板。
- LiveKit Agent 基础集成。
- 语音服务开发参考。

### Dify

GitHub：https://github.com/langgenius/dify

用途：

- AI 评分工作流。
- 训练报告生成。
- 教学知识库检索。
- AI Prompt 管理。

### Langfuse

GitHub：https://github.com/langfuse/langfuse

用途：

- 模型调用追踪。
- Token 统计。
- Prompt 版本管理。
- AI 请求性能分析。

以上项目采用前必须核验当前版本、依赖服务、部署要求和开源许可证。

## 2.3 技术架构原则

1. 业务后端与 AI 服务分离。
2. 语音引擎与业务会话分离。
3. 模型供应商采用适配器模式。
4. 文字和语音使用统一 Session。
5. Dify 不承担实时音频传输。
6. 不在前端暴露任何长期模型密钥。
7. 所有数据库变更采用增量迁移。
8. 保持现有业务 API 兼容。
9. AI 服务不直接访问现有业务数据库，优先通过 ThinkPHP API 获取业务数据。
10. 所有异步任务支持失败重试和幂等处理。

# 第三部分：产品功能需求 PRD

## 3.1 产品模块

### 模块 A：对练课程

功能：

- 课程列表。
- 课程详情。
- 课程分类。
- 课程搜索。
- 课程难度。
- 课程训练目标。
- 课程对应场景。

课程字段：

| 字段        | 说明     |
| ----------- | -------- |
| title       | 课程名称 |
| description | 课程介绍 |
| category_id | 分类     |
| difficulty  | 难度     |
| objectives  | 训练目标 |
| duration    | 建议时长 |
| cover       | 封面     |
| status      | 状态     |

验收：

- 可以浏览课程。
- 可以查看课程详情。
- 可以进入课程对应场景。
- 已下架课程不能创建新的对练。

### 模块 B：AI 角色

功能：

- 角色列表。
- 角色详情。
- 角色头像。
- 角色性格。
- 角色身份。
- 角色表达风格。
- 角色行为规则。
- 角色知识范围。

角色示例：

| 角色     | 训练方向 |
| -------- | -------- |
| 学生     | 教学互动 |
| 教师     | 教学指导 |
| 家长     | 沟通协调 |
| 面试官   | 表达能力 |
| 培训导师 | 专业知识 |

角色配置结构：

{
"identity": "学生",
"personality": "有一定抵触情绪",
"speaking_style": "自然口语",
"behavior_rules": [
"根据教师回答调整态度",
"不主动泄露所有问题",
"保持学生身份"
],
"knowledge_scope": [],
"forbidden_behaviors": []
}

验收：

- 角色可以独立创建和维护。
- 角色可以绑定多个场景。
- 不同角色具备明显不同的对话行为。

### 模块 C：训练场景

功能：

- 场景管理。
- 场景目标。
- 场景背景。
- 场景角色绑定。
- 难度设置。
- 训练时长。
- 最大对话轮数。
- 场景评分规则。

场景示例：

名称：课堂纪律管理训练。

AI 角色：不愿意配合的学生。

学员身份：任课教师。

训练目标：

1. 判断课堂问题。
2. 与学生有效沟通。
3. 控制课堂秩序。
4. 避免激化矛盾。

难度：

- 初级。
- 中级。
- 高级。

验收：

- 一个场景可以绑定多个角色配置。
- 可以设置独立评分规则。
- 可以限制最大轮数和训练时长。

### 模块 D：文字对练

功能：

- 创建对练会话。
- AI 多轮对话。
- 消息流式输出。
- 上下文记忆。
- 结束对练。
- 保存对话。
- 失败重试。

要求：

1. 每次对练创建独立 Session。
2. 每个 Session 绑定一个场景。
3. 每条消息保存角色、内容、时间。
4. AI 回复采用流式传输。
5. 支持用户主动结束。
6. 对话历史不能跨 Session 混淆。
7. 上下文长度超过限制时采用摘要压缩策略。

验收：

- 连续完成至少 10 轮对话。
- AI 不丢失核心场景信息。
- 刷新页面后可以恢复历史对话。
- 结束后消息完整保存。

### 模块 E：实时语音对练

功能：

- 麦克风权限。
- 开始语音。
- 停止语音。
- 实时语音识别。
- AI 语音回复。
- 实时字幕。
- 用户打断 AI。
- 网络状态提示。
- 语音连接恢复。
- 语音和文字切换。

要求：

1. 语音与文字共享同一 Session。
2. 每次语音输入生成对应转录文本。
3. AI 语音回复同步生成文字记录。
4. 支持用户打断 AI。
5. 支持网络中断后重新连接。
6. 语音文件按配置决定是否留存。
7. 语音连接 Token 具有有效期。
8. 结束对练后关闭音频连接并释放资源。

验收：

- 能够完成连续语音对话。
- 能够查看实时字幕。
- 用户可以打断 AI。
- 语音记录能够关联对应消息。
- 语音和文字上下文一致。

### 模块 F：AI 自动评分

评分采用 100 分制。

| 评分维度       | 权重 |
| -------------- | ---- |
| 专业知识掌握   | 20   |
| 表达与沟通能力 | 20   |
| 问题分析能力   | 20   |
| 应变与处理能力 | 20   |
| 训练目标达成度 | 20   |

每项评分必须包含：

- score。
- weight。
- reason。
- evidence。
- strengths。
- weaknesses。
- suggestions。

评分原则：

1. 只评价学员发言。
2. 不把 AI 自身的表现计入学员得分。
3. 不得凭空生成对话证据。
4. 证据必须关联真实消息。
5. 缺少足够信息时标记证据不足。
6. 总分根据各维度得分和权重计算。
7. 评分结果必须经过数据结构校验。

建议评分结构：

{
"total_score": 82,
"dimensions": [
{
"code": "communication",
"name": "表达与沟通能力",
"score": 85,
"weight": 20,
"reason": "表达清晰，但引导性不足",
"evidence": [
{
"message_id": "消息ID",
"quote": "实际对话中的原文"
}
],
"strengths": [],
"weaknesses": [],
"suggestions": []
}
],
"summary": "整体表现良好",
"next_training": []
}

验收：

- 评分结构符合 JSON Schema。
- 所有证据可以定位原始消息。
- 分数计算规则正确。
- 评分任务支持失败重试。
- 不会因为重复请求产生重复报告。

### 模块 G：学习报告

报告包含：

1. 综合得分。
2. 评分等级。
3. 能力维度。
4. 能力雷达图。
5. 对话记录。
6. 关键表现分析。
7. 优点。
8. 问题。
9. 改进建议。
10. 推荐复训内容。

验收：

- 学员可以查看自己的报告。
- 报告支持历史查询。
- 不允许访问其他用户报告。
- 报告生成失败可以重试。

### 模块 H：训练历史

功能：

- 历史对练列表。
- 对练详情。
- 对练时间。
- 训练时长。
- 训练场景。
- 综合得分。
- 报告入口。

验收：

- 支持分页。
- 支持按时间筛选。
- 支持按课程筛选。
- 支持进入历史报告。

# 第四部分：技术架构设计

## 4.1 总体架构

UniApp 学员端
↓
ThinkPHP API
↓
AI Practice Service
↓
┌─────────────────────┐
│ Session Manager     │
│ Dialogue Engine     │
│ Role Engine         │
│ Scenario Engine     │
│ Evaluation Engine   │
│ Model Adapter       │
└─────────────────────┘
↓
┌─────────────────────┐
│ LiveKit Agents      │
│ Dify Workflow       │
│ Cloud LLM           │
│ Cloud ASR           │
│ Cloud TTS           │
└─────────────────────┘

## 4.2 服务职责

### ThinkPHP

负责：

- 用户认证。
- 用户权限。
- 课程数据。
- 角色和场景管理。
- Session 创建。
- Token 签发。
- 训练记录。
- 报告访问权限。
- 模型用量业务统计。

### AI Practice Service

负责：

- AI 会话管理。
- Prompt 组装。
- 角色状态管理。
- 模型调用。
- 流式文字输出。
- 消息持久化。
- 评分任务触发。
- Dify 集成。
- 统一模型适配。

### LiveKit Agent Worker

负责：

- 实时音频处理。
- WebRTC Agent 接入。
- 语音轮次识别。
- ASR / TTS / S2S 集成。
- 语音打断。
- 实时语音事件处理。

### Dify

负责：

- 评分工作流。
- 报告生成。
- 教学知识库。
- 训练建议。
- Prompt 实验和工作流迭代。

Dify 不作为会话的唯一存储系统。

## 4.3 统一模型适配器

目录：

src/providers/

结构：

providers/
├── llm/
│   ├── llm.interface.ts
│   ├── qwen.provider.ts
│   ├── deepseek.provider.ts
│   └── doubao.provider.ts
├── stt/
│   ├── stt.interface.ts
│   └── cloud-stt.provider.ts
├── tts/
│   ├── tts.interface.ts
│   └── cloud-tts.provider.ts
└── realtime/
├── realtime.interface.ts
└── realtime.provider.ts

要求：

- 不允许在业务模块中直接写死模型供应商。
- 模型请求统一设置超时。
- 模型请求支持错误分类。
- 模型请求支持日志追踪。
- API Key 从环境变量或安全配置中心读取。
- 供应商切换不影响业务 API。

## 4.4 统一 Session

文字和语音必须使用统一会话结构。

Session 状态：

CREATED
ACTIVE
PAUSED
FINISHING
COMPLETED
FAILED
CANCELLED

会话生命周期：

创建 Session
→ 用户开始对练
→ 多轮消息交互
→ 结束 Session
→ 保存对话
→ 触发评分
→ 生成报告
→ COMPLETED

要求：

- Session 必须归属用户。
- Session 必须绑定场景。
- Session 必须记录模型配置快照。
- Session 必须记录 Prompt 版本。
- Session 必须支持幂等结束。
- 已结束 Session 不允许继续写入正常对话。

## 4.5 前后端通信

文字模式：

- HTTP 创建 Session。
- SSE 或 WebSocket 流式输出。
- HTTP 获取历史消息。

语音模式：

- HTTP 获取短期连接 Token。
- LiveKit WebRTC 连接。
- Data Channel 或业务消息接口传递必要事件。
- AI 服务保存完整对话记录。

## 4.6 安全要求

1. 前端不得持有模型 API Key。
2. LiveKit Token 由服务端签发。
3. Token 只能访问授权房间。
4. Token 设置短有效期。
5. Session 必须进行用户归属校验。
6. 所有业务接口执行 Bearer Token 认证。
7. 重要接口进行频率限制。
8. 音频文件使用私有存储。
9. 文件下载使用短期签名 URL。
10. 关键操作记录审计日志。

# 第五部分：数据库设计

## 5.1 数据库原则

使用现有 MySQL。

新增 AI 对练业务表，统一采用 ai_practice_ 前缀。

禁止：

- 删除现有业务表。
- 修改现有用户表结构。
- 重建现有用户体系。
- 重复创建课程订单体系。
- 直接修改生产数据库。

开发前必须扫描现有数据库命名规范、字段类型、主键类型、软删除规则和时间字段规则。

以下字段定义是逻辑设计，最终 SQL 必须适配现有数据库规范。

## 5.2 课程表：ai_practice_course

| 字段        | 类型建议          | 说明     |
| ----------- | ----------------- | -------- |
| id          | bigint            | 主键     |
| title       | varchar(150)      | 课程名称 |
| category_id | bigint            | 分类 ID  |
| description | text              | 介绍     |
| cover       | varchar(500)      | 封面     |
| difficulty  | varchar(20)       | 难度     |
| objectives  | json              | 训练目标 |
| duration    | int               | 建议时长 |
| status      | tinyint           | 状态     |
| sort        | int               | 排序     |
| created_at  | datetime          | 创建时间 |
| updated_at  | datetime          | 更新时间 |
| deleted_at  | datetime nullable | 软删除   |

## 5.3 角色表：ai_practice_role

| 字段                | 类型建议     | 说明     |
| ------------------- | ------------ | -------- |
| id                  | bigint       | 主键     |
| name                | varchar(100) | 角色名称 |
| avatar              | varchar(500) | 头像     |
| identity            | varchar(100) | 身份     |
| personality         | text         | 性格     |
| speaking_style      | text         | 语言风格 |
| behavior_rules      | json         | 行为规则 |
| knowledge_scope     | json         | 知识范围 |
| forbidden_behaviors | json         | 禁止行为 |
| status              | tinyint      | 状态     |
| version             | int          | 版本     |
| created_at          | datetime     | 创建时间 |
| updated_at          | datetime     | 更新时间 |

## 5.4 场景表：ai_practice_scenario

| 字段             | 类型建议     | 说明     |
| ---------------- | ------------ | -------- |
| id               | bigint       | 主键     |
| course_id        | bigint       | 课程 ID  |
| role_id          | bigint       | 默认角色 |
| name             | varchar(150) | 场景名称 |
| description      | text         | 场景介绍 |
| background       | text         | 场景背景 |
| learner_identity | varchar(100) | 学员身份 |
| objectives       | json         | 训练目标 |
| difficulty       | varchar(20)  | 难度     |
| max_turns        | int          | 最大轮数 |
| duration         | int          | 时长     |
| scoring_rules    | json         | 评分规则 |
| status           | tinyint      | 状态     |
| created_at       | datetime     | 创建时间 |
| updated_at       | datetime     | 更新时间 |

## 5.5 会话表：ai_practice_session

| 字段             | 类型建议          | 说明         |
| ---------------- | ----------------- | ------------ |
| id               | bigint            | 主键         |
| session_no       | varchar(64)       | 会话编号     |
| user_id          | bigint            | 用户 ID      |
| course_id        | bigint            | 课程 ID      |
| scenario_id      | bigint            | 场景 ID      |
| role_id          | bigint            | 角色 ID      |
| interaction_mode | varchar(20)       | text / voice |
| status           | varchar(20)       | 会话状态     |
| started_at       | datetime          | 开始时间     |
| finished_at      | datetime nullable | 结束时间     |
| duration         | int               | 实际时长     |
| total_turns      | int               | 消息轮数     |
| prompt_version   | int               | Prompt 版本  |
| model_snapshot   | json              | 模型配置快照 |
| context_summary  | text              | 上下文摘要   |
| created_at       | datetime          | 创建时间     |
| updated_at       | datetime          | 更新时间     |

## 5.6 消息表：ai_practice_message

| 字段           | 类型建议              | 说明                      |
| -------------- | --------------------- | ------------------------- |
| id             | bigint                | 主键                      |
| message_no     | varchar(64)           | 消息编号                  |
| session_id     | bigint                | 会话 ID                   |
| user_id        | bigint                | 用户 ID                   |
| speaker        | varchar(20)           | user / assistant / system |
| message_type   | varchar(20)           | text / audio / transcript |
| content        | longtext              | 文本内容                  |
| audio_url      | varchar(500) nullable | 音频地址                  |
| audio_duration | int                   | 音频时长                  |
| sequence       | int                   | 消息序号                  |
| provider       | varchar(50)           | 模型供应商                |
| model          | varchar(100)          | 模型                      |
| input_tokens   | int                   | 输入 Token                |
| output_tokens  | int                   | 输出 Token                |
| trace_id       | varchar(100)          | 调用追踪 ID               |
| created_at     | datetime              | 创建时间                  |

要求：

- session_id + sequence 建立唯一约束。
- session_id 建立索引。
- user_id 建立索引。
- 不在消息表存储大体积音频二进制。
- 消息编号使用可追踪的唯一 ID。

## 5.7 评分主表：ai_practice_evaluation

| 字段          | 类型建议     | 说明     |
| ------------- | ------------ | -------- |
| id            | bigint       | 主键     |
| session_id    | bigint       | 会话 ID  |
| user_id       | bigint       | 用户 ID  |
| total_score   | decimal(5,2) | 综合得分 |
| grade         | varchar(20)  | 等级     |
| summary       | text         | 总结     |
| strengths     | json         | 优点     |
| weaknesses    | json         | 问题     |
| suggestions   | json         | 建议     |
| next_training | json         | 推荐训练 |
| status        | varchar(20)  | 评分状态 |
| model         | varchar(100) | 评分模型 |
| created_at    | datetime     | 创建时间 |
| updated_at    | datetime     | 更新时间 |

session_id 应设置唯一约束，确保一个会话只生成一份有效评分报告。

## 5.8 评分明细表：ai_practice_score_detail

| 字段           | 类型建议     | 说明        |
| -------------- | ------------ | ----------- |
| id             | bigint       | 主键        |
| evaluation_id  | bigint       | 评分报告 ID |
| dimension_code | varchar(50)  | 维度编码    |
| dimension_name | varchar(100) | 维度名称    |
| score          | decimal(5,2) | 得分        |
| weight         | decimal(5,2) | 权重        |
| reason         | text         | 评价理由    |
| evidence       | json         | 对话证据    |
| strengths      | json         | 优点        |
| weaknesses     | json         | 不足        |
| suggestions    | json         | 改进建议    |
| created_at     | datetime     | 创建时间    |

## 5.9 Prompt 表：ai_practice_prompt

| 字段       | 类型建议     | 说明                    |
| ---------- | ------------ | ----------------------- |
| id         | bigint       | 主键                    |
| name       | varchar(100) | Prompt 名称             |
| type       | varchar(30)  | role / scoring / report |
| content    | longtext     | Prompt 内容             |
| version    | int          | 版本                    |
| status     | tinyint      | 状态                    |
| created_at | datetime     | 创建时间                |
| updated_at | datetime     | 更新时间                |

## 5.10 模型配置表：ai_practice_model_config

| 字段       | 类型建议     | 说明                       |
| ---------- | ------------ | -------------------------- |
| id         | bigint       | 主键                       |
| provider   | varchar(50)  | 供应商                     |
| model      | varchar(100) | 模型标识                   |
| model_type | varchar(30)  | llm / stt / tts / realtime |
| config     | json         | 非敏感配置                 |
| enabled    | tinyint      | 是否启用                   |
| priority   | int          | 优先级                     |
| created_at | datetime     | 创建时间                   |
| updated_at | datetime     | 更新时间                   |

重要：API Key 不直接存入该表明文，必须使用安全配置管理。

## 5.11 用量表：ai_practice_usage

| 字段         | 类型建议      | 说明                       |
| ------------ | ------------- | -------------------------- |
| id           | bigint        | 主键                       |
| session_id   | bigint        | 会话 ID                    |
| user_id      | bigint        | 用户 ID                    |
| provider     | varchar(50)   | 供应商                     |
| model        | varchar(100)  | 模型                       |
| usage_type   | varchar(30)   | llm / stt / tts / realtime |
| input_units  | decimal(12,4) | 输入用量                   |
| output_units | decimal(12,4) | 输出用量                   |
| cost         | decimal(12,6) | 估算费用                   |
| currency     | varchar(10)   | 币种                       |
| request_id   | varchar(100)  | 请求编号                   |
| created_at   | datetime      | 创建时间                   |

## 5.12 数据库索引

至少建立：

- session_no 唯一索引。
- user_id + created_at 联合索引。
- session_id + sequence 唯一索引。
- evaluation.session_id 唯一索引。
- scenario.course_id 索引。
- message.session_id 索引。
- usage.session_id 索引。

数据库迁移必须支持：

- 正向迁移。
- 回滚。
- 重复执行保护。
- 迁移记录。
- 测试数据库验证。

# 第六部分：API 接口设计

## 6.1 业务 API

统一遵循现有 ThinkPHP API 返回结构。

认证：
Authorization: Bearer {token}

具体路由前缀和响应包装必须先检查现有项目，以下为建议逻辑路由。

### 课程

GET /practice/courses

GET /practice/courses/{id}

### 角色

GET /practice/roles

GET /practice/roles/{id}

### 场景

GET /practice/scenarios

GET /practice/scenarios/{id}

### 会话

POST /practice/session/create

POST /practice/session/finish

GET /practice/session/detail

GET /practice/session/messages

GET /practice/session/history

### 语音

POST /practice/session/token

POST /practice/session/voice/refresh-token

### 评分

GET /practice/evaluation/report

GET /practice/evaluation/history

POST /practice/evaluation/retry

## 6.2 创建会话请求

POST /practice/session/create

{
"scenario_id": 1001,
"interaction_mode": "text"
}

响应逻辑：

{
"code": 0,
"message": "success",
"data": {
"session_id": "会话编号",
"status": "CREATED",
"interaction_mode": "text"
}
}

## 6.3 获取语音 Token

POST /practice/session/token

{
"session_id": "会话编号"
}

响应：

{
"code": 0,
"message": "success",
"data": {
"token": "短期凭证",
"url": "LiveKit 服务地址",
"room_name": "授权房间",
"expires_at": "有效期"
}
}

要求：

- Token 由后端签发。
- 验证当前用户是否拥有 Session。
- 限制房间权限。
- 设置短有效期。
- 不返回长期 API Key。

## 6.4 结束对练

POST /practice/session/finish

{
"session_id": "会话编号"
}

要求：

- 幂等处理。
- 停止语音任务。
- 保存未完成消息。
- 触发异步评分任务。
- 返回报告生成状态。

## 6.5 流式文字对话

AI Practice Service 提供内部流式接口。

POST /internal/practice/chat/stream

请求：

{
"session_id": "会话编号",
"message": "学生实际输入内容"
}

响应采用 SSE。

事件类型：

- message_start
- message_delta
- message_complete
- usage
- error

所有内部接口必须经过服务鉴权，不能直接暴露为无认证公共接口。

# 第七部分：前端页面设计

## 7.1 页面结构

建议新增页面模块：

pages/practice/
├── index.vue
├── course-list.vue
├── course-detail.vue
├── scenario-list.vue
├── scenario-detail.vue
├── role-detail.vue
├── session-prepare.vue
├── session-chat.vue
├── session-voice.vue
├── session-result.vue
├── report-detail.vue
└── history.vue

具体路径和路由规范必须根据现有 UniApp 项目调整。

## 7.2 页面要求

### 页面 1：AI 对练首页

展示：

- 推荐训练课程。
- 训练分类。
- 最近训练。
- 继续训练入口。
- 学习统计。

### 页面 2：课程列表

展示：

- 课程封面。
- 课程名称。
- 训练目标。
- 难度。
- 建议时长。

### 页面 3：课程详情

展示：

- 课程介绍。
- 学习目标。
- 场景列表。
- 角色介绍。
- 开始训练。

### 页面 4：训练准备

展示：

- AI 角色。
- AI 角色介绍。
- 场景背景。
- 训练目标。
- 难度。
- 预计时长。
- 文字或语音模式选择。

### 页面 5：文字对练

展示：

- AI 头像。
- 角色名称。
- 对话消息。
- 输入框。
- 发送按钮。
- 结束按钮。
- 对话状态。

### 页面 6：语音对练

展示：

- AI 角色头像。
- 动态语音状态。
- 波形。
- 麦克风按钮。
- 实时字幕。
- 文字切换入口。
- 结束按钮。
- 网络连接状态。

### 页面 7：训练结果

展示：

- 综合分数。
- 评分维度。
- 优点。
- 不足。
- 改进建议。
- 查看报告。

### 页面 8：历史报告

展示：

- 训练时间。
- 训练场景。
- 训练时长。
- 得分。
- 报告入口。

## 7.3 前端开发约束

- 使用项目已有组件。
- 使用 TypeScript。
- 页面状态集中管理。
- API 请求统一封装。
- SSE 连接统一封装。
- 语音连接统一封装。
- 不在页面直接拼接模型请求。
- 不在前端存储模型 API Key。
- 页面必须适配安全区域。
- 处理麦克风权限拒绝。
- 处理网络异常。
- 处理重复点击。
- 处理页面销毁时资源释放。

# 第八部分：Agent AI 开发任务清单

本部分是直接交给 Codex / Claude Code 的执行任务。

执行原则：先检查，再实施；先验证，再进入下一阶段。

## TASK-000：项目扫描和实施规划

目标：

了解现有项目，不修改任何业务代码。

执行步骤：

1. 扫描 hxxt workspace。
2. 找到 UniApp 学员端。
3. 找到 ThinkPHP 后端。
4. 找到现有 API 请求封装。
5. 检查 Bearer Token 认证方式。
6. 检查用户 ID 类型。
7. 检查数据库命名规范。
8. 检查 Redis 使用方式。
9. 检查现有页面路由。
10. 检查 Dify 环境和 API。
11. 检查现有 Docker 部署方式。
12. 输出依赖关系。

交付物：

- docs/project-audit.md
- docs/implementation-plan.md
- docs/existing-api-map.md
- docs/database-conventions.md

验收：

- 所有项目路径真实存在。
- 技术栈有实际文件依据。
- 不修改现有代码。
- 不猜测现有 API。
- 明确所有待确认事项。

## TASK-001：建立项目结构

目标：

建立 AI 对练独立服务。

执行：

1. 创建 services/ai-practice。
2. 初始化 Node.js + TypeScript。
3. 配置 ESLint。
4. 配置 Prettier。
5. 配置 Vitest。
6. 配置环境变量。
7. 配置 Dockerfile。
8. 配置健康检查。
9. 配置统一日志。
10. 编写 README。

目录：

services/ai-practice/
├── src/
│   ├── modules/
│   ├── providers/
│   ├── integrations/
│   ├── infrastructure/
│   ├── common/
│   └── main.ts
├── tests/
├── Dockerfile
├── package.json
├── tsconfig.json
└── README.md

验收：

- npm/pnpm 安装成功。
- TypeScript 编译成功。
- 测试通过。
- Docker 镜像构建成功。
- 健康检查返回正常状态。

## TASK-002：数据库迁移

目标：

建立 AI 对练业务数据结构。

执行：

1. 创建课程表。
2. 创建角色表。
3. 创建场景表。
4. 创建会话表。
5. 创建消息表。
6. 创建评分表。
7. 创建评分明细表。
8. 创建 Prompt 表。
9. 创建模型配置表。
10. 创建用量表。
11. 创建索引。
12. 创建回滚脚本。

验收：

- 所有表创建成功。
- 索引创建成功。
- 迁移可回滚。
- 原有业务表无修改。
- 测试数据库验证通过。

## TASK-003：基础业务 API

目标：

复用现有 ThinkPHP 认证和业务架构。

执行：

1. 实现课程查询。
2. 实现角色查询。
3. 实现场景查询。
4. 实现会话创建。
5. 实现会话详情。
6. 实现历史列表。
7. 实现会话结束。
8. 实现报告查询。
9. 实现权限校验。
10. 实现参数验证。

验收：

- Bearer Token 验证正常。
- 用户不能访问其他用户 Session。
- 所有接口返回符合现有项目规范。
- 接口文档完整。
- 原有接口不受影响。

## TASK-004：AI 模型适配层

目标：

建立统一模型调用接口。

执行：

1. 设计 LLM Provider Interface。
2. 接入一个云端文本模型。
3. 实现流式输出。
4. 实现超时。
5. 实现错误处理。
6. 实现 Token 统计。
7. 实现模型请求追踪。
8. 实现供应商切换。
9. 编写单元测试。

验收：

- 模型可以完成多轮对话。
- 流式响应正常。
- 异常请求可以识别。
- API Key 不出现在客户端。
- 替换供应商不修改业务逻辑。

## TASK-005：AI 角色和场景引擎

目标：

实现可配置 AI 角色。

执行：

1. 建立 Prompt 模板。
2. 建立角色上下文。
3. 建立场景上下文。
4. 建立训练目标。
5. 建立难度配置。
6. 建立角色状态。
7. 建立对话行为约束。
8. 实现上下文组装。
9. 实现上下文摘要。
10. 编写角色一致性测试。

验收：

- 不同角色具有不同表达风格。
- AI 能够保持角色身份。
- AI 能够遵守训练目标。
- AI 不会无故跳出场景。

## TASK-006：文字对练

目标：

完成文字对练完整闭环。

执行：

1. 创建 Session。
2. 发送用户消息。
3. 加载历史上下文。
4. 调用 LLM。
5. 流式输出。
6. 保存用户消息。
7. 保存 AI 消息。
8. 更新轮数。
9. 结束 Session。
10. 支持历史恢复。

验收：

- 连续完成至少 10 轮对话。
- 对话顺序正确。
- 上下文连续。
- 刷新后历史可恢复。
- 异常中断不产生重复消息。

## TASK-007：Dify 评分工作流

目标：

通过 Dify 完成训练评分。

执行：

1. 创建评分 Workflow。
2. 定义输入变量。
3. 输入场景和评分标准。
4. 输入完整对话记录。
5. 分析学员表现。
6. 提取证据消息 ID。
7. 生成维度评分。
8. 生成总结。
9. 生成改进建议。
10. 输出标准 JSON。
11. 服务端校验结果。
12. 保存评分报告。

验收：

- JSON 结构符合 Schema。
- 每个维度有评分依据。
- 证据能够对应真实消息。
- 评分总分计算正确。
- 工作流失败可以重试。
- 重试不会产生重复报告。

## TASK-008：LiveKit 实时语音服务

目标：

建立实时语音 Agent。

执行：

1. 研究 LiveKit Agent Starter Node。
2. 部署 LiveKit Server。
3. 创建 Agent Worker。
4. 实现 Token 验证。
5. 实现房间授权。
6. 接入云端 ASR。
7. 接入云端 LLM。
8. 接入云端 TTS。
9. 实现语音轮次管理。
10. 实现语音打断。
11. 实现转录记录。
12. 实现 Session 消息同步。

如果目标云端供应商有成熟的端到端实时语音模型，可单独实现 S2S Provider，并保留 ASR + LLM + TTS 作为备用实现。

验收：

- 能够完成连续语音对话。
- 能够正常打断 AI。
- 能够获取完整转录。
- 音频连接关闭后释放资源。
- Token 过期后无法继续连接。
- 不同用户无法进入未授权房间。

## TASK-009：前端文字对练

目标：

实现文字训练页面。

执行：

1. 创建对练首页。
2. 创建课程列表。
3. 创建课程详情。
4. 创建场景选择。
5. 创建训练准备页。
6. 创建文字对练页。
7. 创建消息组件。
8. 创建流式输出组件。
9. 创建历史恢复。
10. 创建结束训练入口。

验收：

- 页面完整。
- UI 风格统一。
- 消息显示正确。
- 流式输出正常。
- 网络异常可提示。
- 结束训练能够进入结果流程。

## TASK-010：前端实时语音对练

目标：

实现语音交互。

执行：

1. 集成 LiveKit Client SDK。
2. 封装语音连接服务。
3. 处理麦克风权限。
4. 实现语音状态。
5. 实现动态波形。
6. 实现实时字幕。
7. 实现语音播放。
8. 实现用户打断。
9. 实现断线恢复。
10. 实现文字模式切换。
11. 实现页面销毁清理。

验收：

- H5 完整运行。
- 语音和文字共享 Session。
- 用户可以打断 AI。
- 断线后可以恢复。
- 资源释放正确。

Android 和 HarmonyOS 必须分别验证 WebRTC、麦克风和音频生命周期能力，不能仅凭 H5 运行成功判定多端兼容。

## TASK-011：训练报告

目标：

实现评分报告页面。

执行：

1. 创建报告首页。
2. 创建总分组件。
3. 创建维度评分。
4. 创建雷达图。
5. 创建表现分析。
6. 创建问题列表。
7. 创建改进建议。
8. 创建推荐复训。
9. 创建历史报告列表。

验收：

- 报告字段完整。
- 数据展示正确。
- 空数据处理正确。
- 报告生成中状态正常。
- 报告生成失败支持重试。

## TASK-012：用量和成本统计

目标：

实现模型用量记录。

执行：

1. 记录模型供应商。
2. 记录模型名称。
3. 记录输入 Token。
4. 记录输出 Token。
5. 记录语音使用量。
6. 记录估算成本。
7. 关联 Session。
8. 实现异常请求记录。
9. 建立用量查询接口。

验收：

- 每次模型调用有记录。
- 能够查询单次训练成本。
- 重复回调不会重复计费。
- 成本计算与供应商账单口径有说明。

## TASK-013：安全与性能测试

执行：

1. Session 越权测试。
2. Bearer Token 测试。
3. LiveKit Token 过期测试。
4. 房间权限测试。
5. API 限流测试。
6. 模型超时测试。
7. WebRTC 断线测试。
8. 音频权限测试。
9. 并发测试。
10. 数据库压力测试。
11. 日志脱敏检查。
12. 用户数据隔离测试。

验收：

- 不存在跨用户数据访问。
- 不暴露 API Key。
- 失败请求有明确处理。
- 音频资源正确释放。
- 关键性能指标有测试结果。

## TASK-014：部署和交付

执行：

1. 编写 Dockerfile。
2. 编写 Docker Compose。
3. 配置环境变量。
4. 配置 LiveKit。
5. 配置 AI 服务。
6. 配置 Redis。
7. 配置对象存储。
8. 配置日志。
9. 配置健康检查。
10. 编写部署文档。
11. 编写回滚文档。
12. 完成生产环境验证。

验收：

- 服务可以独立启动。
- 服务可以独立升级。
- 服务异常可以重启。
- 数据不会因为容器重建而丢失。
- 具备基础监控能力。
- 所有密钥不进入 Git。

# 第九部分：Agent AI 执行总指令

以下内容是交给 Codex / Claude Code 的项目总指令。

## 9.1 Agent 身份

你是一名企业级全栈架构师和高级工程师，负责实施汇贤学堂 AI 对练平台。

你必须遵守：

- 先分析现有项目。
- 优先复用已有代码。
- 不得破坏现有业务。
- 不得凭空假设项目目录。
- 不得擅自替换技术栈。
- 不得创建重复业务系统。
- 所有代码必须具备可维护性。
- 所有任务必须具有验收结果。

## 9.2 执行方式

严格按以下阶段执行：

Phase 0：项目扫描。

Phase 1：架构和数据设计。

Phase 2：基础业务服务。

Phase 3：文字对练。

Phase 4：AI 评分。

Phase 5：实时语音。

Phase 6：前端完整集成。

Phase 7：测试和部署。

每个阶段完成后：

1. 检查代码。
2. 运行类型检查。
3. 运行单元测试。
4. 运行必要的集成测试。
5. 检查是否影响原有功能。
6. 更新开发文档。
7. 输出完成情况。
8. 明确剩余问题。

未经验证，不得标记任务完成。

## 9.3 强制开发规范

### 代码规范

- TypeScript 开启严格模式。
- 业务模块高内聚、低耦合。
- 使用依赖注入或清晰的模块边界。
- 不允许巨型组件。
- 不允许重复 API 实现。
- 不允许在组件内直接调用模型 API。
- 不允许使用 any 逃避类型检查。
- 不允许吞掉异常。
- 统一错误码和日志。

### 数据规范

- 所有数据归属必须明确。
- 所有 Session 必须有用户归属。
- 消息必须具有稳定顺序。
- 评分必须关联原始消息。
- 数据库迁移必须可回滚。
- 异步任务必须支持幂等。

### 安全规范

- 不暴露模型 API Key。
- 不提交生产环境密钥。
- 不允许未授权访问。
- 不允许跨用户读取会话。
- 不允许任意访问音频文件。
- 不允许将用户敏感数据写入普通日志。

### UI 规范

- 沿用现有项目视觉规范。
- 适配移动端。
- 优先考虑可访问性。
- 统一按钮、颜色、间距和状态。
- 加载、错误、空状态必须完整。
- 不能只有静态页面。
- 页面之间必须形成真实业务流程。

## 9.4 禁止事项

1. 未扫描项目就开始创建代码。
2. 未经确认修改原有用户表。
3. 未经确认修改原有认证逻辑。
4. 重新创建用户中心。
5. 重新创建订单支付系统。
6. 将模型 API Key 放入前端。
7. 使用模拟数据冒充已完成的 API。
8. 使用静态页面冒充可运行功能。
9. 将 Dify 当成实时语音服务器。
10. 未经验证声称支持 HarmonyOS。
11. 未经测试直接部署生产环境。
12. 擅自删除用户已有代码和配置。

## 9.5 任务状态

所有任务统一使用：

- TODO：未开始。
- IN_PROGRESS：进行中。
- BLOCKED：被阻塞。
- REVIEW：等待验收。
- DONE：已完成。

每项任务必须记录：

- 任务编号。
- 任务名称。
- 负责人。
- 依赖任务。
- 修改文件。
- 测试结果。
- 验收结果。
- 剩余问题。

## 9.6 交付文档

最终必须输出：

docs/
├── ai-practice/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   ├── DEPLOYMENT.md
│   ├── SECURITY.md
│   ├── TEST-PLAN.md
│   ├── DEVELOPMENT-PLAN.md
│   └── TASK-TRACKER.md

## 9.7 最终完成标准

项目只有在以下条件全部满足后才算完成：

1. 文字对练可以正常运行。
2. 实时语音可以正常运行。
3. 文字和语音共享会话。
4. AI 角色能够保持一致。
5. 对话记录完整。
6. AI 自动评分正常。
7. 报告可以查看。
8. 历史记录正常。
9. 用户数据隔离正确。
10. 模型费用可统计。
11. 核心测试通过。
12. 部署文档完整。
13. Android 和 HarmonyOS 的兼容性结论有真实测试依据。

# 第十部分：开发优先级与最终交付

## 10.1 开发优先级

| 优先级 | 模块       | 目标         |
| ------ | ---------- | ------------ |
| P0     | 项目扫描   | 明确现有工程 |
| P0     | 数据库设计 | 业务数据基础 |
| P0     | 基础 API   | 业务闭环     |
| P0     | 文字对练   | 核心功能     |
| P0     | AI 评分    | 核心价值     |
| P1     | LiveKit    | 实时语音     |
| P1     | 语音字幕   | 对话记录     |
| P1     | 学习报告   | 结果展示     |
| P1     | 历史记录   | 训练闭环     |
| P2     | 能力画像   | 长期学习     |
| P2     | 个性化复训 | 智能推荐     |
| P2     | 多角色协作 | 扩展能力     |

## 10.2 MVP 最终交付清单

### 产品

- 

  AI 对练首页

- 

  课程列表

- 

  课程详情

- 

  角色选择

- 

  场景选择

- 

  文字对练

- 

  实时语音对练

- 

  评分报告

- 

  历史记录

### 后端

- 

  业务 API

- 

  会话管理

- 

  消息存储

- 

  评分服务

- 

  报告服务

- 

  权限校验

- 

  用量统计

### AI

- 

  模型适配器

- 

  角色 Prompt

- 

  场景 Prompt

- 

  Dify 评分 Workflow

- 

  LiveKit Agent

- 

  ASR / TTS

- 

  对话记录

- 

  结构化报告

### 工程

- 

  数据库迁移

- 

  Docker 部署

- 

  环境配置

- 

  日志监控

- 

  单元测试

- 

  集成测试

- 

  安全测试

- 

  部署文档

# 项目实施最终指令

请从 TASK-000 开始执行。

第一阶段只进行项目扫描、架构核对和实施计划制定，不要直接批量创建文件或修改现有项目。

完成 TASK-000 后，输出：

1. 现有项目真实目录结构。
2. 可以复用的前端模块。
3. 可以复用的 ThinkPHP API。
4. 当前数据库规范。
5. 当前认证机制。
6. Dify 和模型服务现状。
7. LiveKit 部署条件。
8. 需要新增的服务和目录。
9. 已发现的技术风险。
10. TASK-001 至 TASK-014 的实际执行顺序。

如果发现原项目与本文档存在冲突，先列出冲突、影响范围和建议处理方案，不得擅自覆盖原有实现。

在 TASK-000 验收通过后，按任务依赖逐步实施。

**最终目标：交付一个能够真实运行、可持续维护、可扩展到 H5 / Android / HarmonyOS 的汇贤学堂 AI 对练产品，而不是一套只有页面和演示效果的原型。**