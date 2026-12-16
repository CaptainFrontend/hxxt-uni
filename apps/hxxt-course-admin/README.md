# 汇贤学堂 V2.0 课程运营管理后台 (`apps/hxxt-course-admin`)

基于 Vue 3 + TypeScript + Vite 构建的 V2.0 AI 智能课程运营管理后台（默认监听 `5175`），用于管理模块化课程树（模块 / 章节 / 10+ 类教学活动）、活动表单配置、课程预览、版本发布与复制。

> 接口契约与交付验收详情参见 [../../docs/v2-course-platform/V2-COURSE-API-AND-DEPLOY.md](../../docs/v2-course-platform/V2-COURSE-API-AND-DEPLOY.md) 与 [../../docs/v2-course-platform/V2-COURSE-ACCEPTANCE-REPORT.md](../../docs/v2-course-platform/V2-COURSE-ACCEPTANCE-REPORT.md)。

---

## 目录结构

```text
apps/hxxt-course-admin/
├── src/
│   ├── api/
│   │   └── client.ts                    # /api/v2/edu/* 请求客户端
│   ├── components/
│   │   ├── ActivityConfigForm.vue       # 多类型教学活动动态配置表单
│   │   └── CoursePreviewModal.vue       # 课程结构与活动预览弹窗
│   ├── types/
│   │   └── edu.ts                       # 课程、模块、章节与活动类型定义
│   ├── App.vue                          # 管理台主界面
│   ├── main.ts
│   └── style.css
├── index.html
├── vite.config.ts                       # 默认端口 5175
├── tsconfig.json
└── package.json
```

---

## 常用命令

```bash
pnpm install
pnpm run dev         # 启动本地开发服务（http://0.0.0.0:5175）
pnpm run typecheck   # vue-tsc 类型检查
pnpm run build       # 类型检查并构建生产产物
pnpm run preview     # 本地预览构建产物（端口 4175）
```
