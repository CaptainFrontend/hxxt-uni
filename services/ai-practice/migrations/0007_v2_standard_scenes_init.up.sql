-- 汇贤学堂 AI 对练平台 V2.0 — 标准训练场景配置模型与首批场景「述职对练 SC-REPORT-001」（正向）

CREATE TABLE IF NOT EXISTS `practice_scene_templates` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '0=平台标准场景，>0=租户自定义场景',
  `scene_code` VARCHAR(64) NOT NULL,
  `scene_name` VARCHAR(160) NOT NULL,
  `category` VARCHAR(120) NOT NULL DEFAULT '',
  `description` TEXT NULL,
  `training_objectives` JSON NOT NULL,
  `ai_role_config` JSON NOT NULL,
  `difficulty_config` JSON NOT NULL,
  `conversation_strategy` JSON NOT NULL,
  `evaluation_rule` JSON NOT NULL,
  `interaction_modes` JSON NOT NULL,
  `duration_config` JSON NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' COMMENT 'DRAFT / ACTIVE / DISABLED',
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_scene_tenant_code` (`tenant_id`, `scene_code`),
  KEY `idx_scene_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='V2.0标准与自定义训练场景配置表';

CREATE TABLE IF NOT EXISTS `practice_scene_versions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `scene_id` BIGINT UNSIGNED NOT NULL,
  `version` INT UNSIGNED NOT NULL,
  `snapshot_json` JSON NOT NULL,
  `change_note` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_scene_version` (`scene_id`, `version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='训练场景规则与提示词版本快照表';

CREATE TABLE IF NOT EXISTS `practice_scene_reviews` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `session_no` VARCHAR(64) NOT NULL,
  `scene_code` VARCHAR(64) NOT NULL,
  `reviewer_id` BIGINT UNSIGNED NOT NULL,
  `adjusted_score` DECIMAL(5,2) NULL DEFAULT NULL,
  `review_comment` TEXT NOT NULL,
  `rescore_requested` TINYINT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_scene_review_session` (`tenant_id`, `session_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='对练评分人工复核与重评记录表';

-- ==================== 种子：SC-REPORT-001 述职汇报对练（配置化标准场景） ====================

INSERT IGNORE INTO `practice_scene_templates` (
  `id`, `tenant_id`, `scene_code`, `scene_name`, `category`, `description`,
  `training_objectives`, `ai_role_config`, `difficulty_config`,
  `conversation_strategy`, `evaluation_rule`, `interaction_modes`, `duration_config`,
  `status`, `version`
) VALUES (
  1, 0, 'SC-REPORT-001', '述职汇报对练', '职场沟通 / 管理能力 / 汇报表达',
  '模拟企业正式述职会议，由 AI 扮演直属领导、部门负责人或评审领导小组，围绕岗位职责、工作成果、数据支撑、问题复盘、压力追问与下阶段规划进行动态追问与七维结构化评分。',
  JSON_ARRAY(
    '提升结构化述职和工作总结能力',
    '提升工作成果和个人贡献表达能力',
    '提升数据分析和结果展示能力',
    '提升问题分析和反思改进能力',
    '提升面对领导追问时的现场应答能力',
    '提升目标规划和管理沟通能力'
  ),
  JSON_OBJECT(
    'roles', JSON_ARRAY(
      JSON_OBJECT(
        'code', 'direct_manager',
        'name', '直属领导',
        'difficulty', 'beginner',
        'focus', '工作执行、目标完成情况和实际贡献',
        'speaking_style', '温和务实、善意引导，必要时给出结构提示',
        'forbidden_behaviors', JSON_ARRAY('人格攻击', '一次性抛出多个无关问题')
      ),
      JSON_OBJECT(
        'code', 'dept_head',
        'name', '部门负责人',
        'difficulty', 'intermediate',
        'focus', '业务成果、数据指标、资源利用和团队协作',
        'speaking_style', '结果导向、追问数据依据与个人关键贡献',
        'forbidden_behaviors', JSON_ARRAY('人格攻击', '接受空泛表述不追问')
      ),
      JSON_OBJECT(
        'code', 'review_panel',
        'name', '评审领导小组',
        'difficulty', 'advanced',
        'focus', '战略价值、管理能力、个人贡献、问题解决与未来规划',
        'speaking_style', '严谨犀利、强压力追问模糊表达、目标差距与资源约束',
        'forbidden_behaviors', JSON_ARRAY('人格攻击', '偏离述职评审场景')
      )
    )
  ),
  JSON_OBJECT(
    'beginner', JSON_OBJECT('label', '初级', 'role_code', 'direct_manager', 'follow_up_intensity', 'gentle', 'max_turns', 12, 'strictness', 'guided'),
    'intermediate', JSON_OBJECT('label', '中级', 'role_code', 'dept_head', 'follow_up_intensity', 'result_oriented', 'max_turns', 15, 'strictness', 'standard'),
    'advanced', JSON_OBJECT('label', '高级', 'role_code', 'review_panel', 'follow_up_intensity', 'high_pressure', 'max_turns', 18, 'strictness', 'strict')
  ),
  JSON_OBJECT(
    'training_types', JSON_ARRAY('日常述职', '季度述职', '年度述职', '项目述职', '管理述职', '岗位竞聘'),
    'opening_prompt', '请开始你的述职汇报。先介绍目前的岗位职责，以及本阶段主要承担的工作任务。',
    'stages', JSON_ARRAY(
      JSON_OBJECT('stage', 1, 'code', 'opening', 'name', '述职开场', 'goal', '明确岗位职责与阶段任务'),
      JSON_OBJECT('stage', 2, 'code', 'achievements', 'name', '工作目标与成果', 'goal', '核实三大成果、数据支撑与个人贡献'),
      JSON_OBJECT('stage', 3, 'code', 'problems', 'name', '问题与不足', 'goal', '复盘未达预期原因与改进方案'),
      JSON_OBJECT('stage', 4, 'code', 'pressure_probe', 'name', '领导压力追问', 'goal', '质疑模糊表达、区分个人贡献、检验抗压应变'),
      JSON_OBJECT('stage', 5, 'code', 'next_plan', 'name', '下一阶段工作计划', 'goal', '确认下阶段目标、具体措施与时间排期'),
      JSON_OBJECT('stage', 6, 'code', 'closing', 'name', '结束与评价', 'goal', '结束述职并进入七维评估报告')
    ),
    'vague_patterns', JSON_ARRAY('明显提升', '大幅提升', '基本完成', '差不多', '还不错', '效果很好', '做了很多', '有了一定进步'),
    'probe_rules', JSON_ARRAY(
      '一次只提出一个主要问题',
      '必须基于学员上一轮回答动态追问，不重复机械提问',
      '检测到空泛表达且缺少量化数据时，要求给出具体数据、指标或个人贡献案例',
      '不故意刁难或进行人格攻击'
    )
  ),
  JSON_OBJECT(
    'rule_version', 1,
    'total_score', 100,
    'require_evidence', true,
    'mark_missing_data', true,
    'dimensions', JSON_ARRAY(
      JSON_OBJECT('code', 'report_logic', 'name', '汇报逻辑', 'weight', 15, 'criteria', '结构完整、层次清晰、重点突出', 'recommended_training', '结构化汇报表达训练'),
      JSON_OBJECT('code', 'work_achievements', 'name', '工作成果', 'weight', 20, 'criteria', '成果具体、目标明确、贡献清楚', 'recommended_training', '工作成果表达训练'),
      JSON_OBJECT('code', 'data_support', 'name', '数据支撑', 'weight', 15, 'criteria', '数据准确、依据充分、体现价值', 'recommended_training', '数据分析与汇报训练'),
      JSON_OBJECT('code', 'problem_analysis', 'name', '问题分析', 'weight', 15, 'criteria', '发现问题、分析原因、提出改进', 'recommended_training', '问题复盘训练'),
      JSON_OBJECT('code', 'live_response', 'name', '现场应答', 'weight', 15, 'criteria', '回答准确、逻辑清晰、应对追问', 'recommended_training', '领导追问应答训练'),
      JSON_OBJECT('code', 'communication', 'name', '表达沟通', 'weight', 10, 'criteria', '语言流畅、表达专业、重点明确', 'recommended_training', '职场沟通表达训练'),
      JSON_OBJECT('code', 'planning_ability', 'name', '规划能力', 'weight', 10, 'criteria', '目标和措施具备可执行性', 'recommended_training', '管理能力和规划能力训练')
    ),
    'grades', JSON_ARRAY(
      JSON_OBJECT('min', 90, 'label', '优秀'),
      JSON_OBJECT('min', 80, 'label', '良好'),
      JSON_OBJECT('min', 70, 'label', '合格'),
      JSON_OBJECT('min', 60, 'label', '待提升'),
      JSON_OBJECT('min', 0, 'label', '需要加强训练')
    )
  ),
  JSON_ARRAY('text', 'voice'),
  JSON_OBJECT('recommended_minutes', 15, 'min_minutes', 5, 'max_minutes', 30),
  'ACTIVE', 1
);

-- ==================== 同步挂载至统一对练目录（复用现有 UniApp / ThinkPHP 入口） ====================

INSERT IGNORE INTO `ai_practice_course` (
  `id`, `title`, `category_id`, `description`, `cover`, `difficulty`, `objectives`, `duration`, `status`, `sort`
) VALUES (
  101, '述职汇报对练（V2.0标准场景）', 1,
  '面向企业员工、主管与管理者的标准述职实战训练，支持日常/季度/年度/项目/管理/竞聘述职与初级/中级/高级领导动态追问。',
  '', 'intermediate',
  JSON_ARRAY('结构化述职表达', '量化成果与个人贡献', '直面问题与复盘改进', '领导高压追问应答', '下阶段可执行规划'),
  900, 1, 100
);

INSERT IGNORE INTO `ai_practice_role` (
  `id`, `name`, `avatar`, `identity`, `personality`, `speaking_style`, `behavior_rules`, `knowledge_scope`, `forbidden_behaviors`, `status`, `version`
) VALUES
  (101, '直属领导（初级）', '', '直属领导', '务实友善，关注工作执行与目标完成', '温和清晰，适度引导结构化汇报', JSON_ARRAY('一次只问一个主问题', '发现缺少数据时温和提醒补充量化指标'), JSON_ARRAY('日常任务管理', '绩效辅导'), JSON_ARRAY('人格攻击'), 1, 1),
  (102, '部门负责人（中级）', '', '部门负责人', '结果导向，注重业务成果、数据指标与个人贡献', '干练直接，持续追问业务价值与个人关键动作', JSON_ARRAY('一次只问一个主问题', '对空泛成果追问具体数字和个人贡献占比'), JSON_ARRAY('业务经营指标', '跨部门协作'), JSON_ARRAY('人格攻击'), 1, 1),
  (103, '评审领导小组（高级）', '', '评审领导小组', '严谨犀利，从战略价值与管理决策视角高压质询', '专业高压，直击逻辑漏洞、目标差距与资源约束', JSON_ARRAY('一次只问一个主问题', '质疑模糊表述并追问资源减半时的兜底方案'), JSON_ARRAY('战略规划', '组织管理与人才梯队'), JSON_ARRAY('人格攻击'), 1, 1);

INSERT IGNORE INTO `ai_practice_scenario` (
  `id`, `course_id`, `role_id`, `name`, `description`, `background`, `learner_identity`, `objectives`, `difficulty`, `max_turns`, `duration`, `scoring_rules`, `status`
) VALUES
  (101, 101, 101, '述职汇报对练 · 初级（直属领导）', 'SC-REPORT-001 初级：聚焦汇报结构、岗位职责与核心成果表达', '企业阶段性述职会议现场，你的直属领导正在听取你的述职汇报。', '述职汇报人', JSON_ARRAY('明确岗位职责', '条理清晰总结三大成果', '说明问题与改进方向'), 'beginner', 12, 900, JSON_OBJECT('scene_code', 'SC-REPORT-001', 'dimensions', 7), 1),
  (102, 101, 102, '述职汇报对练 · 中级（部门负责人）', 'SC-REPORT-001 中级：结果导向，深度追问业务数据与个人关键贡献', '季度/年度部门述职评审会，部门负责人重点关注你的业务数据支撑与个人不可替代贡献。', '述职汇报人', JSON_ARRAY('用量化数据证明业务价值', '清晰界定个人贡献', '提出可执行的复盘措施'), 'intermediate', 15, 900, JSON_OBJECT('scene_code', 'SC-REPORT-001', 'dimensions', 7), 1),
  (103, 101, 103, '述职汇报对练 · 高级（评审领导小组）', 'SC-REPORT-001 高级：强压力追问目标差距、资源博弈与未来规划', '年度高管述职/岗位竞聘评审现场，评审领导小组将就战略价值、目标未达成原因与资源约束进行高压追问。', '高级汇报人/竞聘者', JSON_ARRAY('高压下保持逻辑严密', '展现管理思维与风险预案', '证明下阶段规划可落地'), 'advanced', 18, 900, JSON_OBJECT('scene_code', 'SC-REPORT-001', 'dimensions', 7), 1);
