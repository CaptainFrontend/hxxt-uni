# 汇贤学堂统一工作区 (`hxxt-uni`)

采用**混合 Workspace 模式**管理汇贤学堂多端客户端与业务服务端项目：各子项目位于 `apps/` 目录下，保留各自的独立 `.git` 仓库与依赖目录（`node_modules` / `vendor` / `oh_modules`）。

---

## 目录总览

```text
hxxt-uni/
├── apps/                  # 7 个客户端工程与 ThinkPHP 业务服务端
├── node_modules/          # 根工作区依赖
├── hxxt.code-workspace    # VS Code / IDE 工作区配置
├── package.json           # 根工作区脚本
├── pnpm-lock.yaml
└── README.md
```

---

## 应用清单（`apps/`）

| 目录 | 定位 | 技术栈 / 包管理 | Git 分支 / 仓库 | 文档入口 |
| :--- | :--- | :--- | :--- | :--- |
| `apps/hxxt-harmonyos` | 鸿蒙 / H5 / Android 主前端 | uni-app + Vue 3 + Vite + uview-next (`pnpm`) | `harmonyos-app` | [README](./apps/hxxt-harmonyos/README.md) · [Overview](./apps/hxxt-harmonyos/docs/overview.md) |
| `apps/huixianxt_harmonyos` | 原生鸿蒙工程（`com.huixianxt.app`） | ArkTS + Hvigor (DevEco Studio) | — | [README](./apps/huixianxt_harmonyos/README.md) |
| `apps/hxxt-mobile` | 移动端（H5 + Android） | uni-app + Vue 2 + uView 1.x | `dev` (`hxxt_uni.git`) | [README](./apps/hxxt-mobile/README.md) · [Overview](./apps/hxxt-mobile/docs/overview.md) |
| `apps/hxxt-pc` | PC 新版（仅 H5） | Vue CLI + uni-app + uView UI 1.8.4 (`npm`) | `refactor/vue-cli` (`hxxt_pc.git`) | [README](./apps/hxxt-pc/README.md) · [Docs](./apps/hxxt-pc/docs/README.md) |
| `apps/hxxt-pc-dev` | PC 旧版（仅 H5） | uni-app + uView UI (HBuilderX) | `dev` (`hxxt_pc.git`) | [README](./apps/hxxt-pc-dev/README.md) |
| `apps/hxxt-app-view` | WebView 壳 App（Android / iOS） | uni-app Vue 2 (HBuilderX) | `main` (`hxxt-app-web.git`) | [README](./apps/hxxt-app-view/README.md) |
| `apps/hxxt-admin` | 管理后台与业务 API 服务端 | ThinkPHP 5.0.24 (PHP + `composer`) | `yzh` (`hxxt_pd.git`) | [README](./apps/hxxt-admin/README.md) |

---

## 常用启动命令

### 1. 前端应用

```bash
# 鸿蒙 / H5 / App 主前端（Vue 3 + Vite）
pnpm --dir apps/hxxt-harmonyos run dev:h5
pnpm --dir apps/hxxt-harmonyos run dev:android
pnpm --dir apps/hxxt-harmonyos run dev:harmony

# PC 新版（H5）
npm --prefix apps/hxxt-pc run dev:h5
```

> 注：根目录 `package.json` 与 `hxxt.code-workspace` 中仍保留部分历史目录名（如 `hxxt-uni-harmonyos`、`hxxt-uni-pc`），日常开发建议直接在对应 `apps/<子项目>` 目录或使用上述 `--dir` / `--prefix` 命令执行。

### 2. ThinkPHP 业务后端（`apps/hxxt-admin`）

```bash
# 本地开发内置服务（默认监听 8088）
php -S 0.0.0.0:8088 -t apps/hxxt-admin/public apps/hxxt-admin/public/router.php
```

### 3. 原生鸿蒙工程（`apps/huixianxt_harmonyos`）

使用 **DevEco Studio** 打开 `apps/huixianxt_harmonyos` 目录进行同步、签名与真机/模拟器运行。
