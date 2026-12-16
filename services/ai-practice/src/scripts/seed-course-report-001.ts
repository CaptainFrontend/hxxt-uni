import mysql from 'mysql2/promise';
import { loadConfig } from '../infrastructure/config/env.js';
import { ActivityRuntimeRegistry } from '../modules/edu-activity/activity-runtime.js';
import { EduCourseService } from '../modules/edu-course/edu-course.service.js';
import { MysqlEduCourseRepository } from '../modules/edu-course/mysql-edu-course.repository.js';
import { EduEnginesService } from '../modules/edu-engines/edu-engines.service.js';
import { MysqlEduEnginesRepository } from '../modules/edu-engines/mysql-edu-engines.repository.js';
import type { InteractiveQuestionType } from '../modules/edu-engines/edu-engines.types.js';

const COURSE_CODE = 'COURSE-REPORT-001';
const TENANT_ID = 1;
const ADMIN_USER_ID = 1;

interface ModuleSeed {
  code: string;
  title: string;
  description: string;
  videos: string[];
  interactives: Array<{
    title: string;
    type: InteractiveQuestionType;
    stem: string;
    options: Record<string, unknown>;
    answer: Record<string, unknown>;
    dimension: string;
  }>;
  game?: {
    gameCode: string;
    title: string;
    levelNo: number;
    badgeCode: string;
    config: Record<string, unknown>;
    hints: string[];
  };
  material?: {
    title: string;
    fileType: 'pdf' | 'ppt' | 'doc';
    allowDownload: boolean;
    portfolioSection: string;
  };
  assignment?: {
    title: string;
    prompt: string;
    portfolioSection:
      | 'work_goals'
      | 'work_achievements'
      | 'data_evidence'
      | 'problem_analysis'
      | 'improvement_plan'
      | 'report_outline';
  };
}

const MODULES_SEED: ModuleSeed[] = [
  {
    code: 'M1-COGNITION',
    title: '模块1：述职认知与入营诊断',
    description: '建立正确的述职认知，明确述职与工作总结的本质差异，完成入营能力基线诊断。',
    videos: [
      '01. 述职与工作总结的三大本质区别',
      '02. 领导在述职会议上真正关注的四个核心维度',
      '03. 不同岗位与职级的述职汇报重点拆解',
      '04. 职场述职最容易踩坑的五大误区',
    ],
    interactives: [
      {
        title: '判断：流水账式汇报是否等于高质量述职',
        type: 'true_false',
        stem: '述职汇报的核心是把过去一年做过的所有日常琐事按时间线全部罗列出来。',
        options: { choices: ['true', 'false'] },
        answer: { correct: 'false' },
        dimension: 'logic',
      },
      {
        title: '单选：部门负责人最关注的述职信息',
        type: 'single_choice',
        stem: '面对部门负责人述职时，以下哪项最能体现你的核心价值？',
        options: {
          A: '每天加班时长与出勤记录',
          B: '围绕部门目标的关键业务成果、量化数据与个人贡献',
          C: '团队所有人的工作过程细节',
          D: '对外部环境困难的抱怨',
        },
        answer: { correct: 'B' },
        dimension: 'achievements',
      },
      {
        title: '多选：述职汇报的核心目标包含哪些',
        type: 'multiple_choice',
        stem: '一次高质量的企业述职汇报应当达成哪些目标？',
        options: {
          A: '清晰呈现阶段性业务价值与个人贡献',
          B: '客观复盘差距并提出可执行的改进计划',
          C: '争取下一阶段的关键资源与目标对齐',
          D: '掩盖问题只报喜不报忧',
        },
        answer: { correct: ['A', 'B', 'C'] },
        dimension: 'logic',
      },
    ],
    material: {
      title: '《年度/季度/项目述职范文精选集》',
      fileType: 'pdf',
      allowDownload: true,
      portfolioSection: 'job_profile',
    },
  },
  {
    code: 'M2-STRUCTURE',
    title: '模块2：述职汇报标准结构',
    description: '掌握金字塔述职结构，设计清晰汇报主线、开场与结尾，产出个人述职提纲。',
    videos: [
      '05. 述职汇报五段式标准结构模型',
      '06. 如何用 30 秒讲清岗位职责与核心目标',
      '07. 汇报主线设计：结论先行的金字塔表达',
      '08. 述职时间控制与开场/结尾高光设计',
    ],
    interactives: [
      {
        title: '拖拽排序：标准述职五段式逻辑顺序',
        type: 'drag_sort',
        stem: '请将以下述职核心模块按最佳汇报逻辑排序',
        options: { items: ['核心成果与数据', '岗位职责与目标', '问题复盘与根因', '下一阶段规划'] },
        answer: { order: ['岗位职责与目标', '核心成果与数据', '问题复盘与根因', '下一阶段规划'] },
        dimension: 'logic',
      },
      {
        title: '填空：金字塔述职开场公式',
        type: 'fill_blank',
        stem: '高效开场应坚持____先行，并用量化____锚定本阶段总体达成度。',
        options: { blanksCount: 2 },
        answer: {
          blanks: [
            ['结论', '观点'],
            ['数据', '指标', '结果'],
          ],
        },
        dimension: 'logic',
      },
      {
        title: '匹配：不同述职环节对应的核心任务',
        type: 'matching',
        stem: '请将述职环节与对应目标进行匹配',
        options: {
          left: ['开场', '成果段', '复盘段'],
          right: ['定调与职责对齐', '数据证明价值', '根因与纠偏'],
        },
        answer: { pairs: { 开场: '定调与职责对齐', 成果段: '数据证明价值', 复盘段: '根因与纠偏' } },
        dimension: 'logic',
      },
    ],
    game: {
      gameCode: 'structure_puzzle',
      title: '关卡1：述职结构拼图挑战',
      levelNo: 1,
      badgeCode: 'BADGE_STRUCTURE_MASTER',
      config: { expectedOrder: ['职责目标', '核心成果', '问题复盘', '下阶段规划'] },
      hints: ['先交代岗位职责与目标基准，再呈现核心成果，接着复盘不足，最后落脚未来规划。'],
    },
    material: {
      title: '《企业级述职 PPT 标准模板》',
      fileType: 'ppt',
      allowDownload: true,
      portfolioSection: 'report_outline',
    },
    assignment: {
      title: '提交个人述职汇报提纲',
      prompt:
        '请按照五段式结构整理你本阶段的个人述职提纲（含岗位目标、3项成果、2项问题及下阶段计划）。',
      portfolioSection: 'report_outline',
    },
  },
  {
    code: 'M3-ACHIEVEMENTS',
    title: '模块3：工作成果与数据化表达',
    description: '学会从繁杂任务中提炼业务成果，区分个人贡献与团队贡献，杜绝空洞表达。',
    videos: [
      '09. 区分“工作动作”与“业务价值成果”',
      '10. STAR-R 法则讲透重点项目贡献',
      '11. 数据化表达：基线、目标值与环比对比',
      '12. 如何客观界定个人贡献与团队贡献',
    ],
    interactives: [
      {
        title: '文本改写：把空泛汇报改写为数据化成果',
        type: 'text_rewrite',
        stem: '请将“本季度我跟进了很多客户，转化率明显提升，效果很好”改写为具备具体动作与量化数据的表达。',
        options: { original: '本季度我跟进了很多客户，转化率明显提升，效果很好。' },
        answer: {
          requiredKeywords: ['转化率', '客户'],
          forbiddenVagueWords: ['明显提升', '效果很好', '差不多'],
          requireMetrics: true,
          minLength: 18,
        },
        dimension: 'data_support',
      },
      {
        title: '单选：如何区分个人贡献与团队成果',
        type: 'single_choice',
        stem: '当汇报跨部门协作项目时，最稳妥且有说服力的表达是？',
        options: {
          A: '全部说成自己一个人完成的',
          B: '明确团队整体结果，同时清晰界定本人主导的关键模块与直接产出',
          C: '只讲团队成绩不提个人职责',
          D: '略过项目过程只报最终数字',
        },
        answer: { correct: 'B' },
        dimension: 'achievements',
      },
      {
        title: '判断：没有基线对比的数据是否具有说服力',
        type: 'true_false',
        stem: '只说“本季度完成 50 万营收”而不说明目标值与上期基线，领导即可准确判断绩效优劣。',
        options: { choices: ['true', 'false'] },
        answer: { correct: 'false' },
        dimension: 'data_support',
      },
    ],
    game: {
      gameCode: 'data_spotter',
      title: '关卡2：数据找茬大师',
      levelNo: 2,
      badgeCode: 'BADGE_DATA_EAGLE',
      config: { issueIds: ['no_baseline', 'vague_growth', 'mixed_team_credit'] },
      hints: [
        '重点检查：是否缺少基线/目标对比、是否使用“大幅提升”等空词、是否混淆团队与个人贡献。',
      ],
    },
    material: {
      title: '《工作成果梳理表 & 数据指标整理表》',
      fileType: 'doc',
      allowDownload: true,
      portfolioSection: 'data_evidence',
    },
    assignment: {
      title: '梳理个人 3 项核心工作成果与数据证据',
      prompt:
        '请列出本阶段最重要的 3 项成果，每项需包含背景目标、个人关键动作及至少 1 个量化指标。',
      portfolioSection: 'work_achievements',
    },
  },
  {
    code: 'M4-REVIEW',
    title: '模块4：问题复盘与根因分析',
    description: '客观识别真实问题，区分表面现象与根本原因，将不足转化为可落地的改进方案。',
    videos: [
      '13. 为什么“完美无缺”的述职反而容易丢分',
      '14. 5-Why 根因分析法：穿透表面找真因',
      '15. 目标未达成时的责任承担与客观归因',
      '16. 把问题转化为可验证的改进闭环',
    ],
    interactives: [
      {
        title: '单选：目标仅达成 75% 时的正确复盘姿态',
        type: 'single_choice',
        stem: '核心 KPI 仅达成 75%，在述职复盘环节应当如何表达？',
        options: {
          A: '强调市场环境太差导致无法完成',
          B: '直面 25% 差距，拆解内部根因并给出下阶段量化追平措施与时间表',
          C: '刻意回避该指标不提',
          D: '归咎于协作部门配合不力',
        },
        answer: { correct: 'B' },
        dimension: 'problem_analysis',
      },
      {
        title: '多选：有效改进措施的必要构成要素',
        type: 'multiple_choice',
        stem: '一条能够让领导放心的改进计划必须包含哪些要素？',
        options: {
          A: '具体可执行的动作',
          B: '明确的完成时间节点',
          C: '可验收的衡量指标',
          D: '“以后加强沟通、更加努力”的口号',
        },
        answer: { correct: ['A', 'B', 'C'] },
        dimension: 'problem_analysis',
      },
      {
        title: '文本改写：将空洞反思改写为根因与改进动作',
        type: 'text_rewrite',
        stem: '请改写“项目延期主要是沟通不够，以后会多注意”，使其包含具体根因与可执行改进动作。',
        options: { original: '项目延期主要是沟通不够，以后会多注意。' },
        answer: {
          requiredKeywords: ['原因', '机制'],
          forbiddenVagueWords: ['多注意', '差不多'],
          requireMetrics: false,
          minLength: 18,
        },
        dimension: 'problem_analysis',
      },
    ],
    game: {
      gameCode: 'scenario_decision',
      title: '关卡3：高压复盘情景决策',
      levelNo: 3,
      badgeCode: 'BADGE_DECISION_PRO',
      config: { optimalChoices: { q1: 'B', q2: 'A' } },
      hints: ['优先选择“承认差距 + 内因剖析 + 可验证纠偏动作”的选项。'],
    },
    material: {
      title: '《问题复盘与根因分析工作表》',
      fileType: 'doc',
      allowDownload: true,
      portfolioSection: 'problem_analysis',
    },
    assignment: {
      title: '提交个人问题复盘与改进清单',
      prompt: '请盘点本阶段 2 项未达预期或可优化项，写出根本原因与下阶段可验证改进措施。',
      portfolioSection: 'problem_analysis',
    },
  },
  {
    code: 'M5-COMMUNICATION',
    title: '模块5：现场表达与沟通掌控',
    description: '提升现场口语化述职表达力，掌握语速停顿、观点聚焦与面对打断的从容应对。',
    videos: [
      '17. 书面述职报告如何转化为口语化讲稿',
      '18. 30 秒电梯法则与 60 秒核心观点陈述',
      '19. 语速、重音与结构化停顿技巧',
      '20. 汇报中途被领导打断时的承接话术',
    ],
    interactives: [
      {
        title: '单选：汇报被领导打断追问细节时怎么处理',
        type: 'single_choice',
        stem: '汇报进行到第 3 分钟时领导突然打断追问某个数据细节，最佳做法是？',
        options: {
          A: '坚持把 PPT 念完最后再回答',
          B: '立即停下直接回应核心结论与数据，再简短过渡回主线',
          C: '紧张沉默不知所措',
          D: '反问领导为什么不先听完',
        },
        answer: { correct: 'B' },
        dimension: 'communication',
      },
      {
        title: '填空：口语化述职表达三原则',
        type: 'fill_blank',
        stem: '现场述职表达要做到短句化、____先行、关键数字____停顿强调。',
        options: { blanksCount: 2 },
        answer: {
          blanks: [
            ['结论', '观点'],
            ['重音', '放慢', '适当'],
          ],
        },
        dimension: 'communication',
      },
      {
        title: '判断：照着 PPT 逐字朗读是否可取',
        type: 'true_false',
        stem: '为了不遗漏细节，述职时应严格照着 PPT 满屏文字逐字朗读。',
        options: { choices: ['true', 'false'] },
        answer: { correct: 'false' },
        dimension: 'communication',
      },
    ],
    game: {
      gameCode: 'challenge_60s',
      title: '关卡4：60秒高光成果表达挑战',
      levelNo: 4,
      badgeCode: 'BADGE_60S_SPEAKER',
      config: { keywords: ['目标', '成果', '数据'], timeLimitSeconds: 60 },
      hints: ['在 60 秒内说清：目标是什么、交付了什么核心成果、量化数据增长了多少。'],
    },
    material: {
      title: '《述职汇报开场与过渡高情商话术集》',
      fileType: 'pdf',
      allowDownload: true,
      portfolioSection: 'report_outline',
    },
  },
  {
    code: 'M6-DEFENSE',
    title: '模块6：现场答辩与领导追问应对',
    description: '拆解领导高频质疑题型，训练成果真实性追问、连续压力追问与不确定问题应答。',
    videos: [
      '21. 述职答辩领导最高频的 10 类追问',
      '22. 成果真实性与归因质疑的“证据三步法”',
      '23. 面对连续三轮压力追问的情绪稳态管理',
      '24. 遇到现场记不清数据的不确定问题如何专业回应',
    ],
    interactives: [
      {
        title: '单选：现场确实记不清某项细分数据时如何回应',
        type: 'single_choice',
        stem: '评审领导追问一个你当下没有带在手边的细分月度数据，最专业的回应是？',
        options: {
          A: '凭感觉现编一个大概数字',
          B: '坦诚说明暂未携带精确值，给出已知区间并承诺会后 2 小时内书面补报',
          C: '转移话题谈其他成绩',
          D: '直接说“不知道”结束对话',
        },
        answer: { correct: 'B' },
        dimension: 'live_qa',
      },
      {
        title: '匹配：领导质疑类型与最佳应答策略',
        type: 'matching',
        stem: '请匹配常见领导质疑与推荐应答策略',
        options: {
          left: ['质疑个人贡献', '质疑目标差距', '质疑数据口径'],
          right: ['说明主导动作与不可替代性', '先认账再给根因与纠偏排期', '明确统计口径与对比基线'],
        },
        answer: {
          pairs: {
            质疑个人贡献: '说明主导动作与不可替代性',
            质疑目标差距: '先认账再给根因与纠偏排期',
            质疑数据口径: '明确统计口径与对比基线',
          },
        },
        dimension: 'live_qa',
      },
      {
        title: '文本改写：高压力质疑下的结构化回应',
        type: 'text_rewrite',
        stem: '领导问“这个项目主要是研发做的，你到底贡献了什么？”请写出客观、有证据的回应。',
        options: { original: '我也一直都在跟进协调，很辛苦的。' },
        answer: {
          requiredKeywords: ['主导', '推动'],
          forbiddenVagueWords: ['很辛苦', '差不多'],
          requireMetrics: true,
          minLength: 20,
        },
        dimension: 'live_qa',
      },
    ],
    game: {
      gameCode: 'leader_followup',
      title: '关卡5：领导连续追问抗压挑战',
      levelNo: 5,
      badgeCode: 'BADGE_PRESSURE_CHAMP',
      config: { minRounds: 3 },
      hints: ['每轮回答保持 20 字以上，包含具体数据、个人动作或明确改进措施。'],
    },
    material: {
      title: '《领导高频追问 30 题与参考应答清单》',
      fileType: 'pdf',
      allowDownload: false, // 刻意配置仅预览不可下载，用于权限验收
      portfolioSection: 'report_outline',
    },
  },
  {
    code: 'M7-PLANNING',
    title: '模块7：下一阶段工作规划',
    description: '制定清晰、可量化、可执行的下一阶段目标、重点任务、衡量指标与资源需求。',
    videos: [
      '25. 从“愿望清单”升级为可执行季度/年度规划',
      '26. OKR 与 KPI 衡量指标的科学设定',
      '27. 风险前置识别与跨部门资源申请技巧',
      '28. 个人能力成长与业务目标双轨对齐',
    ],
    interactives: [
      {
        title: '多选：高质量下一阶段规划的四大核心要素',
        type: 'multiple_choice',
        stem: '一份能获得领导批准的下阶段工作计划应包含哪些要素？',
        options: {
          A: '清晰的量化目标与里程碑',
          B: '重点抓手与关键路径',
          C: '潜在风险与应对预案',
          D: '明确的所需支持与资源边界',
        },
        answer: { correct: ['A', 'B', 'C', 'D'] },
        dimension: 'planning',
      },
      {
        title: '拖拽排序：规划落地拆解四步法',
        type: 'drag_sort',
        stem: '请按正确顺序排列下一阶段规划制定步骤',
        options: {
          items: ['拆解关键任务', '对齐部门战略目标', '识别风险与资源', '设定验收指标与排期'],
        },
        answer: {
          order: ['对齐部门战略目标', '拆解关键任务', '设定验收指标与排期', '识别风险与资源'],
        },
        dimension: 'planning',
      },
      {
        title: '判断：规划中是否可以主动提出合理资源需求',
        type: 'true_false',
        stem: '述职提未来规划时，绝不能向领导提出任何资源或跨部门协同支持需求。',
        options: { choices: ['true', 'false'] },
        answer: { correct: 'false' },
        dimension: 'planning',
      },
    ],
    material: {
      title: '《下一阶段工作规划与资源需求模板》',
      fileType: 'doc',
      allowDownload: true,
      portfolioSection: 'improvement_plan',
    },
    assignment: {
      title: '提交下一阶段工作计划与衡量指标',
      prompt: '请制定你下一季度的 3 项重点目标、关键举措、验收指标与所需支持。',
      portfolioSection: 'improvement_plan',
    },
  },
  {
    code: 'M8-PRACTICE',
    title: '模块8：AI数字人综合实战与结课评估',
    description: '完成 4 种真实述职实战演练与结课综合测评，生成七维能力前后对比成长报告。',
    videos: [
      '29. 实战热身：直属领导一对一述职演练要点',
      '30. 进阶演练：部门负责人正式评审节奏把控',
      '31. 终极答辩：评审领导小组多维追问应对策略',
      '32. 结课复盘：如何读懂七维成长报告并持续精进',
    ],
    interactives: [
      {
        title: '单选：综合实战前授权个人档案的作用',
        type: 'single_choice',
        stem: '在进入 AI 数字人述职实战前授权使用个人述职档案的主要价值是？',
        options: {
          A: '让 AI 领导基于你的真实工作成果和数据进行针对性追问',
          B: '替代自己自动完成发言',
          C: '跳过评分环节',
          D: '仅用于展示封面',
        },
        answer: { correct: 'A' },
        dimension: 'live_qa',
      },
      {
        title: '多选：述职七维评分体系包含哪些核心维度',
        type: 'multiple_choice',
        stem: '以下哪些属于汇贤学堂述职七维 100 分评价体系？',
        options: {
          A: '汇报逻辑 (15分) 与 工作成果 (20分)',
          B: '数据支撑 (15分) 与 问题分析 (15分)',
          C: '现场应答 (15分) 与 表达沟通 (10分)',
          D: '规划能力 (10分)',
        },
        answer: { correct: ['A', 'B', 'C', 'D'] },
        dimension: 'logic',
      },
      {
        title: '判断：游戏积分是否直接等同于能力评价分',
        type: 'true_false',
        stem: '训练营中的游戏闯关积分可以直接替代结课七维能力评估分数。',
        options: { choices: ['true', 'false'] },
        answer: { correct: 'false' },
        dimension: 'logic',
      },
    ],
    game: {
      gameCode: 'leader_followup',
      title: '关卡6：年度述职终极连环答辩',
      levelNo: 2,
      badgeCode: 'BADGE_FINAL_DEFENDER',
      config: { minRounds: 4 },
      hints: ['结合个人已整理的述职档案，逐轮用数据、根因与排期回应评审组追问。'],
    },
    material: {
      title: '《述职汇报自检清单与结课成长指南》',
      fileType: 'pdf',
      allowDownload: true,
      portfolioSection: 'training_results',
    },
  },
];

async function seed(): Promise<void> {
  const config = loadConfig();
  const pool = mysql.createPool({
    host: config.MYSQL_HOST,
    port: config.MYSQL_PORT,
    user: config.MYSQL_USER,
    password: config.MYSQL_PASSWORD,
    database: config.MYSQL_DATABASE,
    charset: 'utf8mb4',
  });

  try {
    const runtime = new ActivityRuntimeRegistry();
    const courseRepo = new MysqlEduCourseRepository(pool);
    const courseService = new EduCourseService(courseRepo, runtime);
    const enginesRepo = new MysqlEduEnginesRepository(pool);
    const enginesService = new EduEnginesService(enginesRepo);

    const existing = await courseRepo.findCourseByCode(TENANT_ID, COURSE_CODE);
    if (existing) {
      const tree = await courseService.getCourseTree(TENANT_ID, existing.id);
      const actCount = tree.modules.reduce(
        (sum, m) => sum + m.chapters.reduce((cs, c) => cs + c.activities.length, 0),
        0,
      );
      console.log(
        `[SKIP] ${COURSE_CODE} already exists (id=${existing.id}, status=${existing.status}, modules=${tree.modules.length}, activities=${actCount})`,
      );
      return;
    }

    // 1. Create standard course
    const course = await courseService.createCourse({
      tenantId: TENANT_ID,
      courseCode: COURSE_CODE,
      title: '职场述职汇报能力训练营',
      subtitle: '从知识掌握、内容组织到 AI 数字人高压答辩的全流程企业级能力训练课程',
      description:
        '将短视频讲解、24项互动练习、6大游戏化关卡、8份实战素材模板、3套多阶段测评与 AI 数字人实时述职对练深度融合，帮助职场人士全面提升七维述职汇报能力。',
      category: '职场沟通 / 管理能力 / 述职汇报',
      level: 'enterprise',
      estimatedHours: 6.5,
      durationDays: 7,
      targetAudience: '企业员工、部门主管、项目负责人、中层管理者',
      objectives: [
        '掌握述职汇报的基本方法与五段式标准结构',
        '能够独立整理工作成果、数据证据和述职材料',
        '能够清晰、有逻辑地进行口语化现场工作汇报',
        '能够客观分析问题根因并提出可执行的改进计划',
        '能够从容应对领导质疑、连续追问和现场答辩',
        '通过 AI 数字人实战演练实现七维能力可量化提升',
      ],
      createdBy: ADMIN_USER_ID,
    });

    // 2. Create Question Bank
    const bank = await enginesService.createQuestionBank({
      tenantId: TENANT_ID,
      courseId: course.id,
      name: '《职场述职汇报能力训练营》标准题库',
      description: '覆盖单选、多选、判断、填空、拖拽排序、内容匹配与文本改写 7 类互动题型',
    });

    const allQuestionIds: number[] = [];
    let videoCount = 0;
    let interactiveCount = 0;
    let gameCount = 0;
    let materialCount = 0;
    let assessmentCount = 0;
    let practiceCount = 0;

    // 3. Build 8 Modules + Chapters + Activities
    for (let mIdx = 0; mIdx < MODULES_SEED.length; mIdx += 1) {
      const mSeed = MODULES_SEED[mIdx]!;
      const mod = await courseService.addModule({
        tenantId: TENANT_ID,
        courseId: course.id,
        code: mSeed.code,
        title: mSeed.title,
        description: mSeed.description,
        sortOrder: mIdx + 1,
        isRequired: true,
        unlockRule: mIdx === 0 ? { mode: 'open' } : { mode: 'sequential' },
        estimatedMinutes: 45,
      });

      // Chapter 1: 短视频讲解 (4 videos per module -> 32 videos total!)
      const chVideo = await courseService.addChapter(TENANT_ID, mod.id, {
        title: '核心微课讲解',
        sortOrder: 1,
        estimatedMinutes: 20,
      });
      for (let vIdx = 0; vIdx < mSeed.videos.length; vIdx += 1) {
        const vTitle = mSeed.videos[vIdx]!;
        await courseService.addActivity(TENANT_ID, chVideo.id, {
          activityType: 'video',
          title: vTitle,
          objective: `掌握「${vTitle}」核心方法`,
          sortOrder: vIdx + 1,
          estimatedMinutes: 5,
          config: {
            videoUrl: `https://cdn.huixianxt.com/courses/report-001/video-${mIdx + 1}-${vIdx + 1}.mp4`,
            durationSeconds: 240,
            minWatchPercent: 80,
            subtitles: [
              {
                lang: 'zh-CN',
                label: '中文字幕',
                cues: [
                  { startSeconds: 0, endSeconds: 15, text: `欢迎学习：${vTitle}` },
                  {
                    startSeconds: 16,
                    endSeconds: 45,
                    text: '核心原则：结论先行、数据支撑、个人贡献清晰。',
                  },
                ],
              },
            ],
            keyPoints: [
              { timeSeconds: 30, title: '核心框架拆解', summary: '建立结构化述职思维' },
              { timeSeconds: 140, title: '真实案例对比', summary: '正反案例直观呈现' },
            ],
          },
        });
        videoCount += 1;
      }

      // Chapter 2: 互动练习、游戏与素材作业
      const chTrain = await courseService.addChapter(TENANT_ID, mod.id, {
        title: '互动练习与任务闯关',
        sortOrder: 2,
        estimatedMinutes: 25,
      });
      let actSort = 1;

      for (const inter of mSeed.interactives) {
        const q = await enginesService.createQuestion({
          tenantId: TENANT_ID,
          bankId: bank.id,
          questionType: inter.type,
          stem: inter.stem,
          options: inter.options,
          answer: inter.answer,
          explanation: `本题重点考察述职七维中的「${inter.dimension}」维度。`,
          dimensionCode: inter.dimension,
          score: 10,
        });
        allQuestionIds.push(q.id);

        await courseService.addActivity(TENANT_ID, chTrain.id, {
          activityType: 'interactive',
          title: inter.title,
          sortOrder: actSort++,
          estimatedMinutes: 4,
          config: {
            exerciseType: inter.type,
            questionId: q.id,
            prompt: inter.stem,
            passScore: 60,
          },
        });
        interactiveCount += 1;
      }

      if (mSeed.game) {
        const gCfg = await enginesService.upsertGameConfig({
          tenantId: TENANT_ID,
          courseId: course.id,
          gameCode: mSeed.game.gameCode,
          title: mSeed.game.title,
          levelNo: mSeed.game.levelNo,
          config: mSeed.game.config,
          passScore: 60,
          pointsReward: 60,
          badgeCode: mSeed.game.badgeCode,
          hints: mSeed.game.hints,
        });
        await courseService.addActivity(TENANT_ID, chTrain.id, {
          activityType: 'game',
          title: mSeed.game.title,
          sortOrder: actSort++,
          estimatedMinutes: 6,
          config: {
            gameCode: gCfg.gameCode,
            gameId: gCfg.id,
            levelNo: gCfg.levelNo,
            timeLimitSeconds: 120,
            passScore: gCfg.passScore,
            pointsReward: gCfg.pointsReward,
            badgeCode: gCfg.badgeCode ?? undefined,
            hints: gCfg.hints,
          },
        });
        gameCount += 1;
      }

      if (mSeed.material) {
        const mat = await enginesService.createMaterial({
          tenantId: TENANT_ID,
          courseId: course.id,
          title: mSeed.material.title,
          fileType: mSeed.material.fileType,
          fileUrl: `https://cdn.huixianxt.com/courses/report-001/material-${mIdx + 1}.${mSeed.material.fileType}`,
          allowDownload: mSeed.material.allowDownload,
          allowOnlineEdit: true,
          portfolioSection: mSeed.material.portfolioSection,
        });
        await courseService.addActivity(TENANT_ID, chTrain.id, {
          activityType: 'material',
          title: mat.title,
          sortOrder: actSort++,
          estimatedMinutes: 5,
          isRequired: false,
          config: {
            materialId: mat.id,
            fileType: mat.fileType,
            fileName: mat.title,
            fileUrl: mat.fileUrl,
            allowDownload: mat.allowDownload,
            injectableToPortfolio: true,
            portfolioSection: mSeed.material.portfolioSection,
          },
        });
        materialCount += 1;
      }

      if (mSeed.assignment) {
        const { activity: assignAct } = await courseService.addActivity(TENANT_ID, chTrain.id, {
          activityType: 'assignment',
          title: mSeed.assignment.title,
          sortOrder: actSort++,
          estimatedMinutes: 10,
          config: {
            assignmentType: 'mixed',
            prompt: mSeed.assignment.prompt,
            portfolioSection: mSeed.assignment.portfolioSection,
            aiGradingEnabled: true,
            maxScore: 100,
            passScore: 60,
          },
        });
        await enginesService.createAssignment({
          tenantId: TENANT_ID,
          courseId: course.id,
          activityId: assignAct.id,
          title: mSeed.assignment.title,
          assignmentType: 'mixed',
          prompt: mSeed.assignment.prompt,
          portfolioSection: mSeed.assignment.portfolioSection,
        });
      }

      // 3 Assessments: Module 1 -> entry_diagnostic, Module 4 -> stage_exam, Module 8 -> final_exam
      if (mIdx === 0 || mIdx === 3 || mIdx === 7) {
        const stage = mIdx === 0 ? 'entry_diagnostic' : mIdx === 3 ? 'stage_exam' : 'final_exam';
        const title =
          mIdx === 0
            ? '入营述职能力诊断测评'
            : mIdx === 3
              ? '期中述职结构与成果阶段测评'
              : '结课七维述职能力综合测评';
        const qSlice =
          mIdx === 0
            ? allQuestionIds.slice(0, 3)
            : mIdx === 3
              ? allQuestionIds.slice(0, 8)
              : allQuestionIds.slice(0, 12);
        const assess = await enginesService.createAssessment({
          tenantId: TENANT_ID,
          courseId: course.id,
          stage,
          title,
          questionIds: qSlice,
          passScore: 60,
        });
        await courseService.addActivity(TENANT_ID, chTrain.id, {
          activityType: 'assessment',
          title,
          sortOrder: actSort++,
          estimatedMinutes: 15,
          config: {
            assessmentId: assess.id,
            stage,
            passScore: 60,
            timeLimitSeconds: 1800,
            useSevenDimensions: true,
          },
        });
        assessmentCount += 1;
      }

      // Module 8: 4 Comprehensive AI / Video Practice Modes
      if (mIdx === 7) {
        const chPractice = await courseService.addChapter(TENANT_ID, mod.id, {
          title: '四大综合 AI 数字人实战模式',
          sortOrder: 3,
          estimatedMinutes: 40,
        });
        const modes = [
          {
            type: 'ai_practice' as const,
            title: '实战模式1：直属领导一对一述职（文字/语音）',
            roleCode: 'direct_manager',
            difficulty: 'beginner' as const,
            trainingType: '日常述职',
          },
          {
            type: 'video_practice' as const,
            title: '实战模式2：部门负责人正式评审（数字人视频）',
            roleCode: 'dept_head',
            difficulty: 'intermediate' as const,
            trainingType: '季度述职',
          },
          {
            type: 'video_practice' as const,
            title: '实战模式3：评审领导小组答辩（数字人视频）',
            roleCode: 'review_panel',
            difficulty: 'advanced' as const,
            trainingType: '管理述职',
          },
          {
            type: 'video_practice' as const,
            title: '实战模式4：年度述职高压挑战（数字人终极实战）',
            roleCode: 'review_panel',
            difficulty: 'advanced' as const,
            trainingType: '年度述职',
          },
        ];

        for (let pIdx = 0; pIdx < modes.length; pIdx += 1) {
          const pm = modes[pIdx]!;
          await courseService.addActivity(TENANT_ID, chPractice.id, {
            activityType: pm.type,
            title: pm.title,
            sortOrder: pIdx + 1,
            estimatedMinutes: 12,
            config:
              pm.type === 'video_practice'
                ? {
                    sceneCode: 'SC-REPORT-001',
                    roleCode: pm.roleCode,
                    avatarId:
                      pm.roleCode === 'review_panel'
                        ? 'avatar_panel_chair_01'
                        : 'avatar_leader_female_01',
                    voiceId: pm.roleCode === 'review_panel' ? 'longcheng' : 'longxiaoxia',
                    difficulty: pm.difficulty,
                    trainingType: pm.trainingType,
                    minTurns: 4,
                    injectPortfolio: true,
                    allowVoiceFallback: true,
                  }
                : {
                    sceneCode: 'SC-REPORT-001',
                    mode: 'text',
                    roleCode: pm.roleCode,
                    difficulty: pm.difficulty,
                    trainingType: pm.trainingType,
                    minTurns: 3,
                    injectPortfolio: true,
                  },
          });
          practiceCount += 1;
        }
      }
    }

    // 4. Publish immutable v1 snapshot
    const published = await courseService.publishCourse(
      TENANT_ID,
      course.id,
      ADMIN_USER_ID,
      '首门标准课程《职场述职汇报能力训练营》V1.0 正式发布',
    );

    console.log(
      `[SEEDED] ${COURSE_CODE} (id=${course.id}, version=v${published.version.versionNo}) | modules=${MODULES_SEED.length} | videos=${videoCount} | interactives=${interactiveCount} | games=${gameCount} | materials=${materialCount} | assessments=${assessmentCount} | practices=${practiceCount}`,
    );
  } finally {
    await pool.end();
  }
}

void seed();
