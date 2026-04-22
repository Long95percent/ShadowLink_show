# ShadowLink

ShadowLink 是一个多模块 AI 应用项目，当前仓库主要由以下三部分组成：

- `shadowlink-web`：React + Vite 前端，默认运行在 `3000`
- `shadowlink-server`：Spring Boot Java 网关，默认运行在 `8080`
- `shadowlink-ai`：FastAPI Python AI 服务，默认运行在 `8000`

前端不直接请求 Python 服务，而是先走 Java 网关，再由网关转发到 AI 服务。因此本地完整开发联调时，通常需要同时启动这三个模块。

## 项目结构

```text
ShadowLink _final/
├── README.md
├── setup_and_run.bat       # Windows 一键安装并启动
├── deploy/                 # Docker Compose、Nginx、MySQL、Redis、Prometheus 配置
├── docs/                   # 架构与设计文档
├── shadowlink-web/         # Web 前端
├── shadowlink-server/      # Java 网关与业务服务
├── shadowlink-ai/          # Python AI 服务
├── shadowlink-electron/    # Electron 桌面壳
└── shadowlink-web.bak-*/   # 旧版前端备份
```

## 运行架构

本地开发模式下的调用链路如下：

```text
Browser (http://localhost:3000)
        |
        v
shadowlink-web (Vite dev server)
        |
        v
shadowlink-server (http://localhost:8080)
        |
        v
shadowlink-ai (http://localhost:8000)
```

关键点：

- 前端开发服务器内置代理，将 `/api`、`/api/ai`、`/ws` 都转发到 `http://localhost:8080`
- Java 网关通过配置 `shadowlink.ai-service.rest-base-url` 连接 Python AI 服务
- Python AI 服务负责 Agent、RAG、文件处理、LLM 接入等核心能力

## 环境要求

建议至少准备以下环境：

- Python `3.10+`，推荐 `3.11`
- Node.js `18+`
- npm `9+`
- JDK `21`
- Maven Wrapper：仓库已内置 `mvnw.cmd`，无需单独安装 Maven
- Docker Desktop（仅在使用 Docker 启动时需要）

## 推荐启动方式

### 方式一：Windows 一键启动

如果你在 Windows 上开发，最省事的方式是直接使用根目录脚本：

```powershell
.\setup_and_run.bat
```

这个脚本会做以下事情：

- 检查 Python、Node.js、Java 是否已安装
- 首次执行时安装 Python 依赖和前端依赖
- 首次执行时尝试构建 Java 服务
- 首次执行时引导你创建根目录 `.env`
- 分别启动：
  - Python AI 服务：`8000`
  - Java Gateway：`8080`
  - Web 前端：`3000`
- 自动打开浏览器到 `http://localhost:3000`

首次运行会稍慢，后续再执行会快很多。

### 方式二：手动启动，适合日常开发

如果你需要分别调试前后端、查看各自日志、单独重启某个服务，建议手动启动。

#### 第 1 步：启动 Python AI 服务

```powershell
cd .\shadowlink-ai
python -m venv .venv
.\.venv\Scripts\activate
python -m pip install -U pip
pip install -e ".[dev]"
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

启动成功后可访问：

- 健康检查：`http://localhost:8000/health`
- 开发文档：`http://localhost:8000/docs`

说明：

- `shadowlink-ai` 使用 `.env` 读取配置
- 默认模型配置可以通过环境变量覆盖
- 若 `debug=false`，则 `/docs` 不会暴露

#### 第 2 步：启动 Java 网关

新开一个终端：

```powershell
cd .\shadowlink-server
.\mvnw.cmd -pl shadowlink-starter spring-boot:run
```

如果你想明确指定开发环境，也可以这样启动：

```powershell
cd .\shadowlink-server
.\mvnw.cmd -pl shadowlink-starter spring-boot:run -Pdev
```

启动成功后可访问：

- 健康检查：`http://localhost:8080/actuator/health`
- H2 控制台：`http://localhost:8080/h2-console`
- 接口文档：`http://localhost:8080/doc.html`

说明：

- 开发环境默认使用 H2 内存数据库
- `application.yml` 中默认将 AI 服务地址指向 `http://localhost:8000`
- 如果你只启动前端和 Python，不启动 Java，前端页面无法正常工作

#### 第 3 步：启动前端

再开一个终端：

```powershell
cd .\shadowlink-web
npm install
npm run dev
```

启动成功后访问：

- 前端页面：`http://localhost:3000`

说明：

- Vite 已配置开发代理，请保证 Java 网关运行在 `8080`
- 如果 `3000` 端口被占用，Vite 启动会失败或改端口，此时需要同步调整文档和代理配置

## Docker 启动

项目提供了 `deploy/` 下的 Docker Compose 配置，适合需要一键拉起完整环境、附带 MySQL / Redis / Nginx 的情况。

### 开发模式

进入 `deploy` 目录后执行：

```powershell
cd .\deploy
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

如果你还想带上 MySQL 和 Redis：

```powershell
cd .\deploy
docker compose -f docker-compose.yml -f docker-compose.dev.yml --profile with-infra up --build
```

如果还需要监控组件：

```powershell
cd .\deploy
docker compose -f docker-compose.yml -f docker-compose.dev.yml --profile monitoring up --build
```

开发模式下的默认访问地址：

- Web：`http://localhost:3000`
- Java：`http://localhost:8080`
- Python AI：`http://localhost:8000`

### 生产/完整容器模式

先准备环境变量：

```powershell
cd .\deploy
Copy-Item .env.example .env
```

然后按需修改 `deploy/.env` 中的配置，例如：

- `LLM_BASE_URL`
- `LLM_API_KEY`
- `LLM_MODEL`
- `JWT_SECRET`
- 数据库和 Redis 密码

启动命令：

```powershell
cd .\deploy
docker compose up -d --build
```

常用命令：

```powershell
docker compose ps
docker compose logs -f shadowlink-server
docker compose logs -f shadowlink-ai
docker compose logs -f nginx
docker compose down
```

生产容器模式下，Nginx 默认暴露：

- `http://localhost`

## 配置说明

### 根目录 `.env`

`setup_and_run.bat` 首次运行时会在项目根目录生成 `.env`，主要用于本地脚本和 Python AI 服务读取，例如：

```env
SHADOWLINK_LLM_BASE_URL=https://api.openai.com/v1
SHADOWLINK_LLM_API_KEY=your-api-key
SHADOWLINK_LLM_MODEL=gpt-4o
SPRING_PROFILES_ACTIVE=dev
```

适用场景：

- 使用 `setup_and_run.bat`
- 手动启动 `shadowlink-ai`
- 本地临时覆盖模型参数

### `deploy/.env`

Docker Compose 使用的是 `deploy/.env`，模板文件为 `deploy/.env.example`。

典型字段包括：

- `LLM_BASE_URL`
- `LLM_API_KEY`
- `LLM_MODEL`
- `SPRING_PROFILES_ACTIVE`
- `JWT_SECRET`
- `DB_*`
- `REDIS_PASSWORD`

注意：

- 根目录 `.env` 和 `deploy/.env` 不是同一份配置文件
- 本地手动启动与 Docker 启动的变量命名也不完全相同，这是当前仓库的既有设计

## 默认端口

- `3000`：前端开发服务器
- `8080`：Java 网关
- `8000`：Python AI 服务
- `80`：Docker/Nginx 对外入口
- `3306`：MySQL（Docker）
- `6379`：Redis（Docker）
- `3001`：Grafana（启用 monitoring profile 时）
- `9090`：Prometheus（启用 monitoring profile 时）
- `5005`：Java 远程调试端口（Docker dev）

## 启动顺序建议

为了减少排错成本，推荐按下面顺序启动：

1. 先启动 `shadowlink-ai`
2. 再启动 `shadowlink-server`
3. 最后启动 `shadowlink-web`
4. 浏览器打开 `http://localhost:3000`

如果页面打不开或接口报错，请先分别确认：

- `http://localhost:8000/health` 是否返回成功
- `http://localhost:8080/actuator/health` 是否返回成功
- 前端终端里是否有代理报错

## 常见问题

### 1. 前端能打开，但发送消息失败

通常是 Java 网关或 Python AI 服务没有启动成功。

检查顺序：

1. 打开 `http://localhost:8080/actuator/health`
2. 打开 `http://localhost:8000/health`
3. 查看 `shadowlink-server` 是否还能连到 `8000`

### 2. Python 服务启动了，但 `/docs` 打不开

只有在调试模式开启时 FastAPI 才会暴露文档页。开发模式一般可用，生产模式默认可能关闭。

### 3. Java 服务启动失败

优先检查：

- 是否安装了 JDK `21`
- 是否使用仓库自带的 `mvnw.cmd`
- 首次依赖下载是否被网络或代理拦截

### 4. 前端接口 404 或跨域异常

本项目开发模式依赖 Vite 代理，前端请求的是 `/api`，不是直接写死 Python 地址。请确认：

- `shadowlink-web` 正在用 `npm run dev` 启动
- `shadowlink-server` 正在监听 `8080`
- 没有自行修改 `vite.config.ts` 的代理配置

### 5. 模型调用失败

优先检查：

- `SHADOWLINK_LLM_BASE_URL` 或 `LLM_BASE_URL` 是否正确
- `API Key` 是否填写
- 模型名是否可用
- 本地模型服务或云端 API 是否可达

## 开发建议

- 日常前后端联调：优先使用手动启动方式，日志最清晰
- Windows 快速体验：优先使用 `setup_and_run.bat`
- 需要数据库、Redis、Nginx 或演示完整部署：使用 `deploy/` 下的 Docker Compose
- 如果只是修改前端 UI，不建议每次都走 Docker 全量启动

## 相关目录

- `shadowlink-ai/README.md`：Python AI 服务说明
- `contracts/`：接口、协议与设计约定
- `docs/`：架构设计文档
- `deploy/`：部署配置

如果后续项目启动方式或端口有变更，请优先同步更新本文件，避免根目录 README 与实际代码再次脱节。
