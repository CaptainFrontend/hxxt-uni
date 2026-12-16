# 汇贤学堂 AI 对练平台 V2.0

## 产品需求、技术架构、数据库设计与 Agent AI 开发计划

**版本：** V2.0
**技术路线：** 混合自研 + 混合部署
**升级策略：** 基于 V1.0 渐进演进，不推倒重建

# 1. 项目概述

## 1.1 产品定位

将现有 AI 对练平台升级为面向企业培训、课程学习、智能教学和组织能力提升的 AI 智能培训平台。

以 AI 对练为核心，扩展 LMS、AI 数字人、多人实时会议、多 Agent 协作、自研模型能力、统一用户中心和商业化系统。

## 1.2 技术路线决策

### 模型路线：方案 C，混合自研

1. 第一阶段：成熟开源模型私有化部署，建立统一推理接口。
2. 第二阶段：利用汇贤学堂课程、教学、对练和语音数据开展领域微调。
3. 第三阶段：建立训练数据集、模型评测、版本管理和灰度发布体系。
4. 第四阶段：逐步形成自有 LLM、ASR、TTS 领域模型能力。

V2.0 不以从零预训练基础模型作为交付前提。

### 部署路线：混合部署

- 自有环境：核心私有模型、敏感数据处理、训练和评测。
- 云端环境：弹性模型推理、复杂任务、音视频服务和对象存储。
- 统一模型网关：屏蔽不同模型供应商和部署位置的差异。
- 数据治理：敏感数据未经授权不得发送至云端模型。

## 1.3 V1.0 资产继承原则

优先复用：

- ThinkPHP 业务后端和已有 JSON API。
- MySQL 现有数据和业务模型。
- UniApp 移动端及已有页面。
- Node.js + TypeScript AI Service。
- Dify 工作流和知识库。
- LiveKit 实时音视频基础设施。
- 已有对练、评分、报告和用量统计能力。

开发前必须核对实际代码、数据库、测试和部署状态。不得把历史任务报告当成当前代码已验证的证据。

# 2. 产品需求 PRD

## 2.1 产品端

| 端            | 功能                                                   |
| ------------- | ------------------------------------------------------ |
| UniApp 移动端 | H5、Android、HarmonyOS，学习、对练、会议、数字人、报告 |
| Web 学习端    | 课程学习、考试、AI 对练                                |
| Web 管理后台  | 用户、组织、课程、班级、订单、模型、Agent、运营管理    |
| API 平台      | 对现有业务系统和未来第三方系统提供标准接口             |

## 2.2 用户角色

- 平台超级管理员。
- 平台运营人员。
- 企业管理员。
- 培训管理员。
- 讲师。
- 学员。
- 系统服务账号。

权限采用 RBAC，并叠加租户、组织和资源数据范围控制。

## 2.3 功能模块

| 模块         | 功能范围                                     | 优先级 |
| ------------ | -------------------------------------------- | ------ |
| 统一用户中心 | 登录、注册、账号绑定、组织、租户、角色、权限 | P0     |
| LMS          | 课程、章节、班级、学习计划、任务、考试、证书 | P0     |
| AI 对练      | 文字、语音、视频、场景、评分、报告           | P0     |
| 多 Agent     | Agent 注册、任务编排、工具调用、审核、追踪   | P0     |
| 模型平台     | 模型注册、路由、限流、成本、版本、评测       | P0     |
| 订单支付     | 商品、套餐、订单、支付、退款、权益           | P0     |
| ASR/TTS      | 实时识别、转录、合成、音色、术语优化         | P1     |
| 多人会议     | 房间、成员、转录、发言人、纪要、行动项       | P1     |
| AI 数字人    | 形象、讲稿、语音、口型同步、实时互动         | P1     |
| 模型训练     | 数据集、微调、评测、模型发布                 | P1     |
| 数据分析     | 学习、对练、组织、模型和商业化报表           | P1     |

## 2.4 核心业务流程

### 课程学习

注册登录 → 加入组织 → 选择课程或套餐 → 创建订单 → 支付 → 获得权益 → 加入班级 → 学习课程 → 完成任务/考试 → 获得证书。

### AI 对练

选择课程 → 选择场景 → 配置角色和难度 → 选择交互模式 → 创建会话 → AI 实时交互 → 评分 → 生成报告 → 查看历史记录。

### 多人会议

创建会议 → 邀请成员 → 加入 LiveKit 房间 → 实时音频 → ASR 转录 → 发言人映射 → AI 总结 → 会议纪要和行动项。

### 数字人教学

选择数字人 → 选择课程和讲稿 → 配置声音 → TTS 生成语音 → 驱动口型和动作 → 播放或实时交互 → 保存学习记录。

### 多 Agent 协作

用户任务 → 主控 Agent → 任务规划 → 专业 Agent → 知识检索和工具调用 → 汇总 → 质量审核 → 返回结果。

### 模型持续优化

授权数据 → 脱敏清洗 → 数据集 → 基准评测 → 微调 → 安全评测 → 灰度发布 → 线上监控 → 优化或回滚。

## 2.5 AI 对练详细要求

- 场景、角色、难度、评分维度可配置。
- 支持文字、语音和视频模式。
- 支持流式响应、中断、重试和会话恢复。
- 保存会话消息和必要的媒体引用。
- 评分覆盖知识准确性、专业程度、逻辑表达、沟通技巧和任务完成度。
- 报告包括总分、维度得分、证据、问题和改进建议。
- 支持讲师人工复核。
- 记录模型版本、评分规则版本和提示词版本。

评分结果必须尽可能关联原始对话证据或时间戳，不允许模型无依据编造事实。

## 2.6 AI 数字人详细要求

- 数字人形象资产管理。
- 形象和声音授权记录。
- 音色、语速、语言和情绪配置。
- 课程讲稿驱动。
- TTS 音频生成。
- 视频口型同步和动作驱动。
- 预生成教学视频。
- 实时问答和互动。
- 生成任务状态、结果和资源统计。

实施顺序：预生成视频 → 流式语音与口型同步 → 实时互动。

## 2.7 多人会议详细要求

- 房间创建、邀请、加入、退出。
- 成员静音和发言状态。
- 录音授权和状态提示。
- 实时 ASR。
- 发言人身份映射。
- 转录时间轴。
- 会议摘要、结论和行动项。
- 纪要编辑、确认和导出。
- 会议历史和搜索。

声纹识别涉及个人生物特征，必须单独进行授权和合规评估。优先采用会议轨道身份映射。

## 2.8 多 Agent 平台

专业 Agent：

- 主控 Agent：任务理解、规划和调度。
- 教学 Agent：教学问答和知识解释。
- 对练 Agent：角色扮演和对练执行。
- 评估 Agent：评分和能力分析。
- 知识 Agent：知识库和业务资料检索。
- 会议 Agent：转录分析和纪要。
- LMS Agent：学习计划和进度分析。
- 运营 Agent：培训运营数据分析。
- 审核 Agent：事实校验和安全审核。

平台能力：

- Agent 注册、版本、启用和停用。
- 能力描述和输入输出 Schema。
- DAG 工作流、并行和条件分支。
- 工具权限和调用审计。
- 上下文和受控记忆。
- 超时、重试、熔断和人工接管。
- 执行轨迹、成本和耗时。
- 结果审核。

Agent 不得直接获得数据库或所有业务 API 的无限权限。

## 2.9 模型平台

分为四层：

1. 模型接入层：私有开源模型和云端模型。
2. 模型服务层：统一推理 API、路由、限流、缓存和降级。
3. 模型训练层：数据集、微调、评测、模型版本和发布。
4. 模型运营层：成本、延迟、成功率、质量和使用量。

模型路由规则：

- 按任务类型路由。
- 按数据敏感等级路由。
- 按模型能力路由。
- 按成本和延迟路由。
- 按模型状态降级。
- 按组织或用户灰度发布。

私有模型不可用时，只有满足数据授权策略的请求才允许切换云端模型。

## 2.10 订单支付

- 商品、SKU 和套餐管理。
- 订单创建、取消和关闭。
- 支付渠道适配。
- 支付回调验签和幂等。
- 退款申请、审核和处理。
- 权益发放、冻结、扣减和恢复。
- 交易流水和账单。
- 支付对账和异常补偿。

订单、支付和权益必须分开建模。金额使用整数最小货币单位存储，禁止浮点数。

# 3. 技术架构

## 3.1 技术选型

| 层级         | 推荐技术                        |
| ------------ | ------------------------------- |
| 移动端       | UniApp + Vue3 + TypeScript      |
| 管理后台     | Vue3 + TypeScript               |
| 现有业务后端 | ThinkPHP                        |
| AI 业务服务  | Node.js + TypeScript            |
| Agent        | 独立 Agent Runtime + Dify       |
| 实时音视频   | LiveKit + WebRTC                |
| LLM 推理     | vLLM 等兼容推理服务             |
| ASR/TTS      | 可替换的开源模型服务            |
| 关系数据库   | MySQL                           |
| 缓存         | Redis                           |
| 消息队列     | RabbitMQ / Redis Streams 等     |
| 向量检索     | Qdrant 等                       |
| 对象存储     | OSS / S3 兼容存储               |
| 监控         | Prometheus + Grafana            |
| 链路观测     | OpenTelemetry + Langfuse        |
| 部署         | Docker Compose 起步，按规模演进 |

## 3.2 服务边界

- api-gateway：统一入口、认证上下文、限流。
- identity-service：用户、组织、角色、租户。
- lms-service：课程、班级、任务、考试。
- practice-service：对练会话和评分。
- agent-runtime：Agent 编排和工具调用。
- model-gateway：模型路由、成本和限流。
- media-service：LiveKit、ASR、TTS、数字人任务。
- commerce-service：商品、订单、支付、退款、权益。
- analytics-service：报表和运营分析。

不要求第一天就拆成多个独立部署单元。先建立代码模块边界，再根据性能、团队和部署需求拆分。

## 3.3 混合部署

自有环境：

- 核心私有模型。
- 敏感数据处理。
- 模型训练和评测。
- 核心业务服务。

云端环境：

- 弹性模型 API。
- 对象存储和备份。
- 音视频节点。
- 需要弹性扩容的服务。

安全原则：

- 敏感数据优先私有处理。
- 云端调用前执行数据脱敏和授权检查。
- 模型训练与线上推理资源隔离。
- 私有环境和云环境之间使用加密链路。
- 密钥进入安全配置或密钥管理系统。

## 3.4 内部模型接口示例

```
interface ModelRequest {
  taskType: 'chat' | 'score' | 'summary' | 'asr' | 'tts';
  tenantId: string;
  userId: string;
  dataClassification: 'public' | 'internal' | 'sensitive';
  modelProfile?: string;
  input: unknown;
  traceId: string;
}

interface ModelResponse<T = unknown> {
  requestId: string;
  provider: string;
  model: string;
  modelVersion?: string;
  output: T;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    audioSeconds?: number;
  };
  latencyMs: number;
}
```

流式文本、音频流和视频任务应另行定义协议，不应强行塞进单一 JSON 接口。

# 4. 数据库设计

## 4.1 规范

- 统一主键规范。
- 租户业务表包含 tenant_id。
- 时间统一 UTC 存储。
- 金额使用整数最小货币单位。
- 重要业务记录不随意物理删除。
- 音视频和课程大文件存对象存储，数据库只存元数据和存储 Key。
- 数据访问层强制注入租户上下文。
- 生产数据、测试数据和训练数据隔离。

## 4.2 用户与权限表

| 表名                 | 主要字段                                     |
| -------------------- | -------------------------------------------- |
| iam_tenants          | id、name、code、status、plan_id              |
| iam_users            | id、username、nickname、avatar、status       |
| iam_user_credentials | user_id、credential_type、credential_hash    |
| iam_user_identities  | user_id、provider、provider_uid              |
| iam_organizations    | tenant_id、parent_id、name、org_type         |
| iam_memberships      | tenant_id、user_id、org_id、status           |
| iam_roles            | tenant_id、code、name、scope                 |
| iam_permissions      | code、resource、action                       |
| iam_role_permissions | role_id、permission_id                       |
| iam_user_roles       | user_id、role_id、tenant_id、org_id          |
| iam_data_scopes      | role_id、resource_type、scope_rule           |
| iam_login_logs       | user_id、ip、device、result                  |
| iam_operation_logs   | tenant_id、user_id、action、resource、detail |

## 4.3 LMS 表

| 表名                  | 主要字段                                              |
| --------------------- | ----------------------------------------------------- |
| lms_course_categories | tenant_id、name、parent_id                            |
| lms_courses           | tenant_id、title、cover、description、status、version |
| lms_course_versions   | course_id、version、content_snapshot                  |
| lms_course_chapters   | course_id、parent_id、title、sort、resource_type      |
| lms_learning_plans    | tenant_id、name、start_at、end_at、completion_rule    |
| lms_plan_courses      | plan_id、course_id、required                          |
| lms_classes           | tenant_id、name、course_id、teacher_id                |
| lms_class_members     | class_id、user_id、joined_at、status                  |
| lms_learning_tasks    | plan_id、task_type、resource_id、deadline             |
| lms_learning_records  | user_id、course_id、chapter_id、progress、status      |
| lms_exams             | course_id、name、pass_score、duration                 |
| lms_exam_questions    | exam_id、question_id、score、sort                     |
| lms_exam_attempts     | exam_id、user_id、score、status                       |
| lms_exam_answers      | attempt_id、question_id、answer、score、feedback      |
| lms_certificates      | user_id、course_id、certificate_no、issued_at         |

## 4.4 AI 对练表

| 表名                      | 主要字段                                                     |
| ------------------------- | ------------------------------------------------------------ |
| practice_scenarios        | tenant_id、name、category、difficulty、config_json           |
| practice_roles            | scenario_id、role_type、prompt_version、config_json          |
| practice_sessions         | tenant_id、user_id、scenario_id、mode、status、started_at    |
| practice_messages         | session_id、sequence、sender_type、content、metadata_json    |
| practice_session_assets   | session_id、asset_type、storage_key                          |
| practice_evaluations      | session_id、rule_version、model_version、total_score、status |
| practice_evaluation_items | evaluation_id、dimension、score、evidence_json、feedback     |
| practice_reports          | session_id、evaluation_id、report_json、version              |
| practice_review_records   | evaluation_id、reviewer_id、review_result、comment           |

## 4.5 Agent 表

| 表名                   | 主要字段                                                    |
| ---------------------- | ----------------------------------------------------------- |
| agent_definitions      | code、name、version、status、config_json                    |
| agent_capabilities     | agent_id、capability、input_schema、output_schema           |
| agent_workflows        | name、version、definition_json、status                      |
| agent_workflow_nodes   | workflow_id、node_key、node_type、config_json               |
| agent_tasks            | tenant_id、user_id、workflow_id、status、trace_id           |
| agent_task_steps       | task_id、agent_id、step_no、status、input_json、output_json |
| agent_tool_definitions | tool_code、input_schema、permission_scope                   |
| agent_tool_calls       | task_id、tool_id、arguments、result、status                 |
| agent_memory_records   | tenant_id、user_id、memory_type、content_ref、expires_at    |
| agent_approvals        | task_id、approval_type、status、approver_id                 |
| agent_prompt_versions  | agent_id、version、prompt_content、status                   |

## 4.6 模型平台表

| 表名                  | 主要字段                                           |
| --------------------- | -------------------------------------------------- |
| model_providers       | code、provider_type、endpoint_ref、status          |
| model_registry        | model_code、model_type、provider_id、capabilities  |
| model_versions        | model_id、version、artifact_uri、status            |
| model_routes          | task_type、data_level、priority、fallback_policy   |
| model_deployments     | model_version_id、environment、replicas、status    |
| model_requests        | tenant_id、trace_id、model_id、latency_ms、status  |
| model_usage_records   | request_id、input_units、output_units、cost_amount |
| model_datasets        | name、dataset_type、version、storage_uri           |
| model_dataset_samples | dataset_id、sample_ref、quality_status             |
| model_training_jobs   | dataset_id、base_model_id、config_json、status     |
| model_evaluation_jobs | model_version_id、benchmark_id、result_json        |
| model_release_records | model_version_id、environment、rollout_percent     |

密钥不得明文保存在 endpoint_ref 或 config_json 中。

## 4.7 多媒体表

| 表名                  | 主要字段                                                 |
| --------------------- | -------------------------------------------------------- |
| media_rooms           | tenant_id、room_name、room_type、status                  |
| media_room_members    | room_id、user_id、identity、joined_at、left_at           |
| media_tracks          | room_id、member_id、track_type、track_ref                |
| media_recordings      | room_id、storage_key、duration、status                   |
| media_transcripts     | room_id、speaker_id、start_ms、end_ms、content           |
| media_meeting_reports | room_id、summary、decisions_json、actions_json           |
| avatar_assets         | tenant_id、name、asset_type、storage_key、license_status |
| avatar_voice_profiles | avatar_id、tts_model_id、voice_config_json               |
| avatar_tasks          | tenant_id、avatar_id、script_ref、task_type、status      |
| avatar_task_outputs   | task_id、video_key、audio_key、duration                  |

## 4.8 商业化表

| 表名                         | 主要字段                                                |
| ---------------------------- | ------------------------------------------------------- |
| commerce_products            | tenant_id、product_type、name、status                   |
| commerce_skus                | product_id、sku_code、price_amount、currency            |
| commerce_plans               | name、price_amount、valid_days、quota_config            |
| commerce_orders              | tenant_id、user_id、order_no、total_amount、status      |
| commerce_order_items         | order_id、product_id、sku_id、quantity、unit_price      |
| commerce_payments            | order_id、channel、channel_trade_no、amount、status     |
| commerce_payment_callbacks   | channel、event_id、payload_hash、processed_at           |
| commerce_refunds             | order_id、payment_id、refund_no、amount、status         |
| commerce_entitlements        | tenant_id、user_id、entitlement_type、quota、expires_at |
| commerce_entitlement_ledgers | entitlement_id、change_amount、source_type、source_id   |
| commerce_reconciliations     | channel、bill_date、result、difference_amount           |

## 4.9 审计和统计表

- audit_events：统一业务事件。
- audit_access_logs：访问审计。
- analytics_daily_stats：每日统计快照。
- analytics_event_outbox：事务事件发件箱。

正式建表前必须核对 V1.0 实际表结构、主键、用户 ID 和已有数据，生成可回滚迁移脚本。

# 5. 安全与非功能要求

## 5.1 安全

- HTTPS 和服务间身份认证。
- 密码安全哈希存储。
- 后端强制执行用户、租户和资源权限。
- 支付回调验签和幂等。
- 录音、录像、语音和数字人相关数据进行授权管理。
- 用户数据导出、删除和授权撤回流程。
- AI 输入输出安全检测。
- Agent 工具最小权限。
- 训练、测试和生产环境隔离。
- 管理操作和模型调用可审计。

## 5.2 性能目标

| 指标           | 建议目标                                      |
| -------------- | --------------------------------------------- |
| 普通 API P95   | 小于 500ms，不含模型推理                      |
| 核心业务可用性 | 月度目标 99.9%                                |
| 消息持久化     | 确认后可查询和恢复                            |
| 模型调用       | 超时、重试、追踪和降级                        |
| 支付回调       | 幂等处理                                      |
| 音视频         | 目标设备稳定双向传输                          |
| 数据备份       | 定期备份和恢复演练                            |
| 监控           | API、数据库、GPU、模型、Agent、LiveKit 全链路 |

以上为规划目标，需通过压测和实际硬件预算校准。

# 6. Agent AI 分阶段开发任务

## Phase 0：V1.0 资产盘点

- TASK-200：盘点服务、端口、环境变量、依赖和部署。
- TASK-201：核对 ThinkPHP 数据库、API、用户体系和 Token。
- TASK-202：核对 Node.js AI Service 的代码、接口和测试。
- TASK-203：核对 Dify 应用、知识库和工作流。
- TASK-204：核对 LiveKit 服务和语音链路证据。
- TASK-205：核对 UniApp 页面、路由和音视频兼容情况。
- TASK-206：生成 V1.0/V2.0 功能差异矩阵。
- TASK-207：输出数据库、接口和部署迁移方案。

交付：资产清单、服务依赖图、数据库 ER 图、API 清单、迁移方案和风险报告。

## Phase 1：统一用户中心

- TASK-210：IAM 数据模型和迁移策略。
- TASK-211：统一登录、注册、退出、Token 刷新。
- TASK-212：组织、租户和成员关系。
- TASK-213：RBAC 角色和权限。
- TASK-214：租户上下文和数据权限中间件。
- TASK-215：后台用户、组织和角色管理。
- TASK-216：V1.0 用户兼容迁移。
- TASK-217：登录和操作审计。

验收：老用户正常登录、多组织切换、租户隔离、越权访问拦截。

## Phase 2：LMS 和商业化

- TASK-220：课程、章节、班级、学习计划数据模型。
- TASK-221：课程和章节管理。
- TASK-222：班级和成员管理。
- TASK-223：学习计划和任务。
- TASK-224：学习进度。
- TASK-225：题库和考试。
- TASK-226：证书发放和验证。
- TASK-227：商品、SKU 和套餐。
- TASK-228：订单、支付单、退款状态机。
- TASK-229：支付适配和回调幂等。
- TASK-230：权益发放和扣减。
- TASK-231：支付对账和异常补偿。

验收：购买、支付、权益、学习、考试闭环通过；重复回调不重复发放权益。

## Phase 3：模型网关和多 Agent

- TASK-240：统一模型协议。
- TASK-241：本地 LLM 推理服务。
- TASK-242：云端模型接入。
- TASK-243：模型路由、限流、超时和降级。
- TASK-244：模型用量和成本统计。
- TASK-245：Agent 注册、版本和 Schema。
- TASK-246：Agent Runtime。
- TASK-247：DAG 工作流和并行执行。
- TASK-248：工具注册和权限审计。
- TASK-249：重试、熔断和人工审批。
- TASK-250：迁移 V1.0 评分 Agent 和知识 Agent。
- TASK-251：执行轨迹和 Langfuse 观测。
- TASK-252：Agent 安全评测和提示词版本管理。

验收：私有/云端模型按规则路由；Agent 可追踪、可控权限、可恢复，不出现无限循环。

## Phase 4：自研模型和语音

- TASK-260：训练数据授权、脱敏和清洗。
- TASK-261：课程、教学、对练数据集管理。
- TASK-262：LLM 基准评测集。
- TASK-263：LoRA/QLoRA 领域微调验证。
- TASK-264：ASR API 和实时识别。
- TASK-265：专业术语词表和 ASR 评测。
- TASK-266：TTS API、音色和语速配置。
- TASK-267：TTS 音质、延迟和自然度评测。
- TASK-268：模型版本、灰度和回滚。
- TASK-269：GPU 监控和推理压测。

验收：训练数据可追溯，模型通过评测，能灰度发布和回滚。

## Phase 5：多人会议和数字人

- TASK-270：LiveKit 部署、鉴权和房间管理。
- TASK-271：多人房间和成员状态。
- TASK-272：实时 ASR 和转录时间轴。
- TASK-273：发言人身份映射。
- TASK-274：会议摘要和行动项。
- TASK-275：录音授权和存储。
- TASK-276：数字人资产和授权管理。
- TASK-277：讲稿驱动和预生成视频。
- TASK-278：TTS 音频和口型同步。
- TASK-279：数字人实时互动。
- TASK-280：H5、Android、HarmonyOS 真机验证。

验收：会议转录和纪要可追溯；数字人可播放和交互；目标设备通过真机测试。

## Phase 6：整合和生产发布

- TASK-290：移动端导航、页面和权限整合。
- TASK-291：管理后台业务模块。
- TASK-292：跨端 UI 和音视频验收。
- TASK-293：数据库备份和恢复演练。
- TASK-294：安全和权限审计。
- TASK-295：接口、并发、模型和音视频压测。
- TASK-296：监控、告警和成本看板。
- TASK-297：灰度、回滚和故障演练。
- TASK-298：部署、运维、API 和验收文档。

# 7. Agent 执行规范

## 7.1 Agent 角色

| Agent           | 主要职责                  |
| --------------- | ------------------------- |
| Architect Agent | 架构、模块边界和技术决策  |
| Backend Agent   | ThinkPHP、Node.js 服务    |
| Frontend Agent  | UniApp 和管理后台         |
| Database Agent  | 数据模型和迁移            |
| AI Agent        | 模型、RAG、Agent、评分    |
| Media Agent     | LiveKit、ASR、TTS、数字人 |
| QA Agent        | 单元、集成、E2E 和压测    |
| Security Agent  | 权限、租户、密钥和审计    |
| Release Agent   | 部署、监控、回滚          |

## 7.2 每个任务的执行流程

1. 接收 TASK。
2. 读取现有代码和文档。
3. 检查依赖和影响范围。
4. 输出实施方案。
5. 识别破坏性变更并等待批准。
6. 编码实现。
7. 单元测试。
8. 集成测试。
9. 安全和回归测试。
10. 更新文档和交付证据。
11. 验收后标记完成。

## 7.3 强制约束

- 开发前检查 Git 状态、分支和未提交修改。
- 不覆盖用户已有修改。
- 不擅自重置 Git 历史。
- 不重复开发已验证通过的 V1.0 功能。
- 数据库变更必须提供迁移和回滚脚本。
- API 变更必须更新文档和类型定义。
- 不得用 Mock 数据冒充真实联调。
- 不得伪造外部模型、支付或音视频服务成功状态。
- 每个任务提交测试结果、文件清单和遗留问题。
- 完成状态：未开始、开发中、待测试、测试通过、待验收、已完成、阻塞。

## 7.4 TASK 交付模板

```
TASK 编号：
任务名称：
当前状态：

一、现状检查
- 已有实现：
- 可复用模块：
- 缺失能力：

二、实施方案
- 修改文件：
- 新增文件：
- 数据库变更：
- API 变更：
- 依赖服务：

三、开发结果
- 已完成功能：
- 未完成内容：
- 兼容性处理：

四、测试证据
- 单元测试：
- 集成测试：
- E2E：
- 真机验证：
- 测试结果：

五、风险和遗留问题
- 风险：
- 阻塞：
- 后续任务：

六、交付结论
- 是否达到验收标准：
- 是否允许进入下一 TASK：
```

## 7.5 并行开发规则

1. Architect Agent 冻结架构和接口契约。
2. Database Agent 完成数据模型。
3. Backend Agent 实现 API。
4. Frontend Agent 按契约开发页面。
5. AI 和 Media Agent 并行开发独立能力。
6. QA Agent 持续集成测试。
7. Security Agent 关键节点审查。
8. Release Agent 负责灰度、部署和回滚。

不要让多个 Agent 同时修改 IAM、数据库和同一组核心 API 文件。

# 8. 里程碑与验收

| 里程碑 | 交付             | 验收重点                 |
| ------ | ---------------- | ------------------------ |
| M0     | V1.0 资产盘点    | 现状、复用和迁移路径明确 |
| M1     | 用户中心         | 多租户、角色、登录兼容   |
| M2     | LMS 和商业化     | 学习、支付、权益闭环     |
| M3     | Agent 和模型网关 | 多 Agent、路由、调用审计 |
| M4     | 自研模型能力     | 数据集、微调、评测和发布 |
| M5     | 多媒体能力       | 会议、数字人、跨端验证   |
| M6     | 生产发布         | 安全、性能、运维、回滚   |

允许成熟模块分批上线，不要求所有功能完成后才发布。

# 9. 风险与待确认事项

| 风险/决策     | 建议                                 |
| ------------- | ------------------------------------ |
| GPU 资源      | 先确认 GPU 型号、显存、数量和预算    |
| 模型微调数据  | 先做数据治理和评测集                 |
| 跨端音视频    | 先做 H5、Android、HarmonyOS 技术验证 |
| 数字人成本    | 先预生成，后实时化                   |
| 多 Agent 失控 | 限制步骤、预算、超时和工具权限       |
| IAM 迁移      | 双轨兼容和灰度迁移                   |
| 支付一致性    | 状态机、幂等、对账和补偿             |
| 多租户安全    | 服务层强制注入租户上下文             |

正式开发前还需要确认：

1. 自有 GPU 型号、显存、数量和预算。
2. 允许接入的云端模型供应商和数据范围。
3. 现有用户 ID、登录方式和密码迁移策略。
4. 实际开通的支付渠道和商户主体。
5. 是否存在个人用户与企业用户并存的场景。
6. 数字人形象和声音授权来源。
7. LiveKit 部署地域、并发规模和带宽预算。
8. 现有课程、视频和题库数据迁移范围。

# 10. 第一阶段启动指令

**当前只启动 TASK-200 至 TASK-207。**

第一轮必须输出：

- V1.0 项目目录和服务资产清单。
- Git 状态和未提交修改清单。
- ThinkPHP API 与 MySQL 表结构清单。
- Node.js AI Service 模块和测试报告。
- Dify 工作流和知识库清单。
- LiveKit 运行状态和语音链路证据。
- UniApp 页面和跨端兼容情况。
- V1.0/V2.0 功能差异矩阵。
- 数据库迁移、API 兼容和部署回滚方案。

通过 Phase 0 评审后再启动 IAM。

**禁止一次性执行 TASK-200 至 TASK-298。禁止重写 V1.0 已经验证通过的模块。禁止未经确认修改生产环境、生产数据库、支付配置和 Git 历史。**

# 11. 最终交付标准

V2.0 不以“页面做完”或“代码写完”作为交付标准，而以真实业务流程通过、数据可追踪、权限安全、模型效果可评测、服务可运维和故障可恢复作为验收标准。

最终交付：

- 完整 PRD。
- 总体架构和部署架构。
- 服务边界和 API 契约。
- 数据库 ER 图和迁移脚本。
- IAM、LMS、AI 对练、Agent、模型、媒体和商业化模块。
- 模型训练、评测和发布流程。
- UniApp 和 Web 管理端页面清单。
- 自动化、集成、E2E 和真机测试方案。
- Agent AI 分阶段任务清单。
- 部署、监控、备份、灰度和回滚手册。
- 各里程碑验收报告。

**最终原则：先盘点，再设计；先验证，再开发；先保证业务闭环，再扩大模型和多媒体能力。**