# 本地开发环境说明（不含密钥）

以下为常见默认值，可按本机修改。

| 服务 | 默认地址 | 说明 |
|------|----------|------|
| 前端（Vite） | `http://localhost:3000` | `shadowlink-web` |
| Java 网关 | `http://localhost:8080` | `shadowlink-server`，代理 `/api`、`/api/ai` 等 |
| Python AI | `http://localhost:8000` | `shadowlink-ai`，路径多为 `/v1/...`；调试时可开 `/docs`（需 `debug`） |

## 环境变量（举例）

- **Python**：项目里常用 `SHADOWLINK_*` 前缀（见 `shadowlink-ai/app/config.py`），具体键名以该文件为准。
- **前端**：若有 `VITE_*` 基址类变量，以 `shadowlink-web` 内用法为准；当前开发多依赖 Vite 代理，**不必**写死后端地址。

**不要把 API Key、密码写进仓库**；用本地 `.env`（且已在 `.gitignore` 中）。
