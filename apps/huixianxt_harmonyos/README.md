# 汇贤学堂原生鸿蒙工程 (`huixianxt_harmonyos`)

基于 **ArkTS + Hvigor** 构建的 HarmonyOS 原生应用工程。

---

## 应用信息

- **Bundle Name**：`com.huixianxt.app`
- **版本**：`1.0.0`（`versionCode: 1000000`）
- **工程模型**：Stage 模型（`modelVersion: 26.0.0`）
- **测试依赖**：`@ohos/hypium`、`@ohos/hamock`

---

## 目录结构

```text
huixianxt_harmonyos/
├── AppScope/
│   ├── app.json5            # 应用全局配置（包名、版本号、图标）
│   └── resources/           # 全局资源
├── entry/
│   ├── src/                 # ArkTS 源码与页面资源
│   ├── build-profile.json5
│   ├── hvigorfile.ts
│   └── oh-package.json5
├── hvigor/                  # Hvigor 构建脚本配置
├── oh_modules/              # OHPM 依赖
├── build-profile.json5      # 工程级构建与签名配置
├── code-linter.json5        # 代码规范检查配置
├── hvigorfile.ts
└── oh-package.json5         # 工程级 OHPM 依赖声明
```

---

## 开发与构建

1. 使用 **DevEco Studio** 打开 `apps/huixianxt_harmonyos` 目录。
2. 等待 OHPM 依赖同步与 Hvigor 工程索引完成。
3. 在 `File -> Project Structure -> Signing Configs` 中配置调试或发布签名后，即可运行至鸿蒙模拟器或真机。
