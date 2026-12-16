# 汇贤学堂 V2.0 AI 智能训练平台 — API 与部署手册

**任务编号：** `HX-AI-V2-COURSE-001`  
**核心服务：** `services/ai-practice`（`:3100`）、`services/livekit-agent`、`services/avatar-engine`（`:3200`）  
**运营后台：** `apps/hxxt-course-admin`（Vue 3 + TypeScript + Vite，默认 `:5175`）  
**学员前端：** `apps/hxxt-harmonyos/pages/edu/*`（uni-app Vue 3 + Vite）

---

## 1. 认证与统一契约

- 所有 `/api/v2/edu/*` 接口均复用 IAM 多租户 JWT 认证：`Authorization: Bearer <access_token>`，支持 `X-Tenant-Id` 租户隔离校验。
- 统一响应结构：`{ "code": 0, "message": "success", "data": ... }`。

---

## 2. 核心 API 清单

### 2.1 课程核心与活动引擎（TASK-301 / TASK-302 / TASK-304 / TASK-305）

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| `GET` | `/api/v2/edu/activity-types` | 查询已注册的 10+ 类活动及默认完成规则 |
| `GET` / `POST` | `/api/v2/edu/courses` | 课程列表 / 创建课程 |
| `GET` / `PUT` | `/api/v2/edu/courses/:courseId` | 获取完整课程树（模块-章节-活动-版本）/ 更新课程 |
| `POST` | `/api/v2/edu/courses/:courseId/publish` | 发布不可变版本快照（`edu_course_versions`） |
| `POST` | `/api/v2/edu/courses/:courseId/archive` | 课程下架（历史学员记录零丢失） |
| `POST` | `/api/v2/edu/courses/:courseId/clone` | 复制完整课程结构 |
| `POST` / `PUT` / `DELETE` | `/api/v2/edu/courses/:courseId/modules`、`/modules/:moduleId`、`/modules/reorder` | 模块增删改与排序 |
| `POST` / `PUT` / `DELETE` | `/api/v2/edu/modules/:moduleId/chapters`、`/chapters/:chapterId`、`/chapters/reorder` | 章节增删改与排序 |
| `POST` / `PUT` / `DELETE` | `/api/v2/edu/chapters/:chapterId/activities`、`/activities/:activityId`、`/activities/reorder` | 10 类活动 Schema 校验、拖拽排序与未知类型安全降级 |
| `POST` | `/api/v2/edu/courses/:courseId/enroll` / `pause` / `resume` | 学员报名（锁定版本）、暂停、恢复学习 |
| `GET` | `/api/v2/edu/enrollments/me` | 我的报名课程与总进度 |
| `GET` | `/api/v2/edu/courses/:courseId/learning-map` | 学员学习地图（含模块解锁态与活动进度） |
| `POST` | `/api/v2/edu/activities/:activityId/progress` | 统一教学活动进度上报与完成规则自动判定 |
| `GET` | `/api/v2/edu/records/me` | 我的学习明细记录 |
| `POST` / `GET` / `DELETE` | `/api/v2/edu/activities/:activityId/bookmarks`、`/bookmarks/:bookmarkId` | 视频/图文重点标记书签 |

### 2.2 五大教学引擎与个人成果档案（TASK-306 ~ TASK-310）

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| `POST` / `GET` | `/api/v2/edu/question-banks`、`/questions` | 题库与 7 类互动题管理 |
| `POST` / `GET` | `/api/v2/edu/exercises/submit`、`/exercises/wrong-book` | 7 类互动题自动评分、解析与错题本 |
| `POST` / `GET` | `/api/v2/edu/games`、`/games/play`、`/gamification/me` | 5 款述职游戏关卡配置、闯关评分、积分与徽章 |
| `POST` / `GET` | `/api/v2/edu/materials`、`/materials/:materialId/access` | 6 类素材预览/下载权限校验与审计日志 |
| `POST` | `/api/v2/edu/assignments`、`/assignments/:id/submit`、`/assignment-submissions/:id/grade` | 文本/文件/语音作业提交、批改与档案沉淀 |
| `POST` / `GET` | `/api/v2/edu/assessments`、`/assessments/:id/submit`、`/assessments/attempts/me` | 4 阶段测评组卷、交卷评分与测评报告 |
| `GET` / `PUT` | `/api/v2/edu/portfolio`、`/portfolio/:sectionKey`、`/versions`、`/authorize` | 个人学习成果档案（版本、来源、显式 AI 授权） |
| `PUT` / `GET` | `/api/v2/edu/consents` | 内容/录音/录像显式授权记录管理 |

### 2.3 AI 角色、课程对练联动与七维成长报告（TASK-311 ~ TASK-314）

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| `GET` / `PUT` | `/api/v2/edu/ai-roles`、`/ai-roles/:roleCode` | 3 类 AI 领导角色形象、音色、难度、追问策略与版本管理 |
| `POST` | `/api/v2/edu/linkage/activities/:activityId/launch-practice` | 课程活动启动 AI/数字人对练，自动注入已授权 Portfolio |
| `POST` | `/api/v2/edu/linkage/sessions/:sessionId/complete` | 对练结束回写课程活动完成态、七维能力档案与薄弱项推荐 |
| `DELETE` | `/api/v2/edu/linkage/sessions/:sessionId/media` | 学员主动删除录音录像与媒体授权（合规审计） |
| `POST` / `GET` | `/api/v2/edu/ability/snapshots`、`/reports/growth` | 七维能力快照与入营 vs 结课前后对比成长报告 |

---

## 3. 数据库迁移与首门标准课程初始化

新增 3 组可回滚迁移脚本（均位于 `services/ai-practice/migrations/`）：
- `0008_v2_edu_course_core.{up,down}.sql`（9 张核心课程与活动表）
- `0009_v2_edu_engines.{up,down}.sql`（17 张题库、游戏、素材、作业、测评与档案表）
- `0010_v2_edu_practice_linkage.{up,down}.sql`（3 张 AI 角色、联动与能力成长表，含 3 类领导角色种子）

```bash
# 1. 执行增量迁移
pnpm --dir services/ai-practice run migrate:up
pnpm --dir services/ai-practice run migrate:status

# 2. 幂等初始化首门标准课程《职场述职汇报能力训练营》(COURSE-REPORT-001)
pnpm --dir services/ai-practice run seed:course-report

# 3. 启动后端服务
pnpm --dir services/ai-practice run build
pnpm --dir services/ai-practice run start

# 4. 启动课程运营管理后台
pnpm --dir apps/hxxt-course-admin run dev
```

回滚步骤：执行 `pnpm --dir services/ai-practice run migrate:down` 按版本号逆序安全回滚，不影响存量 `eb_*`、`ai_practice_*` 及 `0001~0007` 表结构。
