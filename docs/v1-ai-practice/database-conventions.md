# 现有数据库规范与增量设计对齐说明 (`database-conventions.md`)

> **依据来源**：`f:\project\hxxt-uni\apps\hxxt-admin\application\database.php`、`apps\hxxt-admin\database\migrations\`、`apps\hxxt-admin\application\api\model\user\User.php`

---

## 1. 现有 MySQL 数据库配置与规范

| 配置项 | 现有配置值 | 来源文件 |
| :--- | :--- | :--- |
| **数据库引擎** | `mysql`（InnoDB） | `apps/hxxt-admin/application/database.php` |
| **默认表前缀** | `eb_` | `apps/hxxt-admin/application/database.php:36` |
| **默认字符集** | `utf8`（非 `utf8mb4`） | `apps/hxxt-admin/application/database.php:34` |
| **自动时间戳** | `false`（业务手动维护） | `apps/hxxt-admin/application/database.php:52` |
| **日期格式** | `Y-m-d H:i:s` | `apps/hxxt-admin/application/database.php:54` |
| **迁移工具** | `topthink/think-migration: 1.*`（Phinx） | `apps/hxxt-admin/composer.json:37` |

---

## 2. 现有核心表字段约定

1. **主键与用户 ID 类型**：
   - 现有表主键 `id` 与用户主键 `uid` 均为 **`int(11)` 整型**（非 `bigint` 或 UUID 字符串）。
2. **时间字段约定**：
   - 现有核心业务表普遍采用 **Unix 时间戳整型**（如 `add_time`、`update_time`、`ctime`）。
3. **软删除与状态字段**：
   - 现有表采用 **`is_del` (`tinyint(1)`, `0`=正常, `1`=删除)** 与 **`is_show` / `status` (`tinyint(1)`)**。

---

## 3. 与 `PRD.md` 第五部分的差异及适配建议

| 差异点 | PRD 逻辑设计 | 现有数据库规范 | 建议适配方案（TASK-002 执行前确认） |
| :--- | :--- | :--- | :--- |
| **表前缀** | `ai_practice_*`（无 `eb_`） | 统一 `eb_` 前缀 | **二选一并全局统一**：<br>方案 A：使用 `ai_practice_*`，ThinkPHP 侧用 `Db::table('ai_practice_*')`；<br>方案 B：使用 `eb_ai_practice_*`，原生适配 ThinkPHP `Db::name('ai_practice_*')`。 |
| **字符集** | 未指定（默认继承） | `database.php` 默认 `utf8` | **强制要求**：所有新增 AI 对练表 DDL 必须显式指定 `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`，防止大模型输出 Emoji 或生僻字报错。 |
| **`user_id` 类型** | `bigint` | `eb_user.uid` 为 `int(11)` | 新表 `user_id` 使用 `bigint unsigned`（兼容 `int(11)` 数值且支持扩展），严禁修改 `eb_user` 表结构。 |
| **时间与软删除** | `created_at` / `updated_at` / `deleted_at` (`datetime`) | `add_time` (`int`) + `is_del` (`tinyint`) | 独立 `Node.js` 服务新表保留 `created_at` / `updated_at` (`datetime`) + `deleted_at` (`datetime nullable`)；ThinkPHP 侧模型显式声明即可兼容。 |
| **迁移机制** | 要求正向迁移、回滚、幂等 | ThinkPHP 已安装 `think-migration` | 指定唯一迁移工具入口（Node 侧 SQL/迁移框架或 `think-migration`），禁止双头维护 DDL。 |

---

## 4. 红线重申（严格遵守 PRD 5.1 & 9.4）

- **严禁**修改 `eb_user`、`eb_special`、`eb_user_login_record` 等现有业务表结构。
- **严禁**直接连接生产数据库执行未在测试库验证的 DDL。
- 所有新增表必须包含 `session_no` 唯一索引、`session_id + sequence` 唯一索引、`evaluation.session_id` 唯一索引及 `user_id + created_at` 联合索引。
