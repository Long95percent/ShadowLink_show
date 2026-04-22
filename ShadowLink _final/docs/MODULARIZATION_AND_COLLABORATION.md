# ShadowLink 模块化整理与协作规范

> **目的**：把仓库按「前端 / 后端 / 功能域」划清边界，用可版本化的接口协议串联多人开发，并逐步把目录与依赖整理成可长期维护的形态。  
> **适用范围**：当前 monorepo（`shadowlink-web`、`shadowlink-ai`、`shadowlink-server`、`shadowlink-electron`、`proto` 等）。未来若拆为多仓库，本文中的 **contracts（契约）** 仍可原样迁移，不因物理仓库数量而失效。

**小组速览（初级向）**：先看 **`docs/PROJECT_TEAM_REPORT.md`**；**契约文件**已落在仓库根目录 **`contracts/`**（OpenAPI、SSE、网关路径、环境说明、新功能协作流程）。

---

## 一、分层视角（不按 L0–L4，按工程与功能）

### 1.1 客户端层（前端与壳）

| 子模块 | 路径（当前） | 职责 |
|--------|----------------|------|
| Web 应用 | `shadowlink-web/` | 聊天、Agent 展示、Brainstorm UI、设置、主题/模式相关 UI；**只通过 HTTP / SSE / WebSocket 与后端对话** |
| Electron（可选） | `shadowlink-electron/` | 桌面壳、与 Web 的集成；不承载领域业务规则 |

**解耦目标**：前端 **零依赖** Python/Java 源码路径；仅依赖环境变量中的 **API 基址** 与下文 **契约**（OpenAPI / 流式协议 / 类型定义）。

### 1.2 边缘与接入层（BFF / 网关）

| 子模块 | 路径（当前） | 职责 |
|--------|----------------|------|
| API 网关 | `shadowlink-server/shadowlink-gateway/` | 鉴权、路由、限流、**SSE/HTTP 转发**（例如将 `/api/ai/agent/stream` 转发到 Python `/v1/agent/stream`）、与会话持久化等横切能力 |
| 认证等 | `shadowlink-server/shadowlink-auth/` 等 | 用户与令牌；对前端暴露统一入口 |

**解耦目标**：网关 **不写死** 业务编排细节；复杂编排逐步收敛到 Python 能力服务或独立模块，网关保持「薄」。

### 1.3 领域能力层（Python AI 服务）

| 功能域 | 路径（当前/建议） | 职责 |
|--------|-------------------|------|
| Agent 编排 | `shadowlink-ai/app/agent/`（含 `react/`、`engine` 等） | 单会话推理、ReAct、工具调用、流式事件产出 |
| Brainstorm（多智能体） | `shadowlink-ai/app/agent/brainstorm/` | 多角色、轮次、与 Agent 差异化的编排；**对外宜独立 API 前缀或清晰子路径** |
| 模式（WorkMode / 主题） | 与 `mode_id`、上下文、`shadowlink-web` 主题预设等联动 | 解析与校验模式配置，隔离不同模式下的默认参数与行为 |
| RAG | `shadowlink-ai/app/api/v1/rag_router.py` + RAG 实现目录（建议归一为 `app/rag/`） | 检索、入库、索引管理；**对外只暴露检索/管理 API，不泄漏内部存储细节** |
| 文件与工具 | `shadowlink-ai/app/tools/`、`file_router`、`mcp_router` | 本地文件、MCP 工具等 |
| 设置与 LLM | `settings_router`、提供商配置 | 模型与密钥等运维向配置（需与网关鉴权、前端设置页对齐） |
| 记忆 | `shadowlink-ai/app/agent/memory/` 等 | 长短期记忆；对 Agent 暴露稳定接口，避免被前端直接调用 |

### 1.4 契约与跨语言层

| 子模块 | 路径（当前） | 职责 |
|--------|----------------|------|
| Protobuf / gRPC | `proto/`（如 `agent_service.proto`、`rag_service.proto`、`memory_service.proto`） | 服务间强类型契约；**以 buf 或脚本生成为准，禁止手写漂移** |

### 1.5 部署与配置

| 子模块 | 路径（当前） | 职责 |
|--------|----------------|------|
| 编排与监控 | `deploy/` | docker-compose、Prometheus 等 |
| 配置模板 | `config/` | LLM、任务等示例配置 |

---

## 二、接口协议清单（协作的「单一真相」来源）

以下协议需要逐步收敛到仓库内固定位置（建议新建 `contracts/`，见第三节）。**修改任一条时，必须走第四节协作流程。**

### 2.1 REST（HTTP + JSON）

**原则**：对外 REST 以 **OpenAPI 3.x** 为权威描述；实现可从 OpenAPI 生成服务端桩或客户端类型，或反向从代码导出 YAML，但 **PR 中必须带可 diff 的契约文件**。

**Python FastAPI 当前路由前缀（实现参考）**（见 `shadowlink-ai/app/main.py`）：

| 前缀 | 功能域 | 说明 |
|------|--------|------|
| `/v1/agent` | Agent | `POST /chat`、`POST /chat/stream`、`POST /stream`、`GET /processes/running`、`POST /cancel/{session_id}` 等 |
| `/v1/rag` | RAG | `POST /query`、`POST /ingest`、`GET /indices` 等 |
| `/v1/mcp` | MCP / 工具 | tools、plugins 等 |
| `/v1/file` | 文件 | upload、ingest、formats 等 |
| `/v1/settings` | 设置与 LLM | providers、llm、info 等 |
| `/v1/system` | 系统 | 如 open 等 |
| `/health`、`/ready` 等 | 健康检查 | 运维探针 |

**Java 网关（示例）**：前端经 `/api` 访问网关；例如 Agent 流式入口 `POST /api/ai/agent/stream` 转发到 Python `POST /v1/agent/stream`（见 `ChatProxyController`）。**完整路径表应以 OpenAPI 与 `contracts/` 为准逐步补全。**

**通用响应约定**：前端 `api.ts` 使用 `ApiResult<T>`（`success` / `code` / `message` / `data`）。新增 REST 接口应 **兼容或明确文档化** 该包装，避免前端各写一套解析逻辑。

### 2.2 SSE（Server-Sent Events）

**用途**：Agent 执行过程流式推送。

**权威说明建议**：`contracts/streaming-agent-sse.md`（待建），内容至少包括：

- **连接方式**：`POST`，`Accept: text/event-stream`（与网关/Python 保持一致）。
- **事件名（event name）**：例如 `heartbeat`、`thought`、`action`、`observation`、`tool_call`、`tool_result`、`token`、`done`、`error`（与 `agent_router` 注释及实现保持一致）。
- **data 载荷**：JSON 字符串；字段含 `event`、`data`、`session_id`、`timestamp` 等（以当前实现为准，文档与代码同步更新）。

**修改 SSE 时**：必须更新 streaming 文档 + 前端 SSE 解析（如 `sse.ts` / `useAgent`）+ 若有自动化则更新契约测试。

### 2.3 WebSocket（若使用）

若会话或 Brainstorm 使用 WebSocket：**单独文档** `contracts/streaming-websocket.md`，定义消息 `type`、payload JSON Schema、心跳与重连策略。未使用前可在契约目录保留占位与「未启用」说明。

### 2.4 JSON Schema（配置与强类型 DTO）

建议为以下对象维护 **版本化** JSON Schema（`contracts/schemas/`）：

- **WorkMode / 主题配置**（与前端 `theme` / 预设及后端 `mode_id` 一致）。
- **Brainstorm 房间状态 / 导出结构**（若跨端存储或导出）。
- **RAG 检索请求/响应**（若 REST 字段复杂，可用 Schema 约束 optional 字段）。

字段变更时：`schema_version` 或 URL `/v2` 策略见第四节。

### 2.5 gRPC / Protobuf

**路径**：`proto/*.proto`。

**规则**：

- `.proto` 为 **服务间** 契约真相；修改后运行仓库内生成脚本（如 `proto/generate.sh` / buf），并将生成代码一并提交或纳入 CI 生成。
- **破坏性变更**：字段重命名、删除、oneof 变更等需发版说明；优先用 `reserved`、新字段并行期。

### 2.6 环境变量与运维约定

各模块通过前缀环境变量配置（如 `shadowlink-ai` 中 `SHADOWLINK_*`）。协作上建议：

- 在 `contracts/env.md` 或 README 片段中列出 **前端** `VITE_*`、**网关** 指向 Python 的 base URL、**Python** 监听端口等。
- 新增变量时：文档 + `.env.example`（若有）同步更新。

---

## 三、如何把项目整理成「成熟仓库」的形态

### 3.1 推荐新增顶层结构

```text
contracts/                    # 接口与配置的「单一真相」
  openapi/                    # 可按 gateway-ai-frontend 拆分多文件
  schemas/                    # JSON Schema（模式、Brainstorm、RAG DTO）
  streaming-agent-sse.md      # SSE 事件与示例
  streaming-websocket.md      # 若启用 WS
  env.md                      # 环境变量说明
docs/
  MODULARIZATION_AND_COLLABORATION.md   # 本文档
  adr/                        # 架构决策记录（可选，一条决策一个简短 md）
```

### 3.2 Python（`shadowlink-ai`）目录导向

- **`app/agent/`**：通用 Agent 编排；**不**混入 RAG 索引实现细节。
- **`app/agent/brainstorm/`** 或后续 **`app/brainstorm/`**：多智能体专用逻辑；通过 **端口（Protocol/接口模块）** 调用 Agent/LLM，避免循环依赖。
- **`app/rag/`**：检索与索引管线；`rag_router` 只做 HTTP 适配。
- **`app/modes/`**（建议新建）：`mode_id` 解析、配置加载、校验（与前端 schema 对齐）。
- **`app/ports/`** 或各域 `interfaces.py`：`RAGRetriever`、`MemoryStore`、`BrainstormOrchestrator` 等抽象，便于单测与换人实现。

### 3.3 前端（`shadowlink-web`）目录导向

- **`src/services/`**：唯一对外请求层；类型与 OpenAPI 或 hand-written 类型 **对齐契约**。
- **`src/features/`** 或按现有结构强化：`chat`、`agent`、`brainstorm`、`settings`、`modes` 分栏；避免单文件无限膨胀。
- **禁止**：`import` 任何后端仓库路径；禁止写死仅本地可用的绝对路径。

### 3.4 Java（`shadowlink-server`）目录导向

- **Gateway**：路由表、转发、鉴权；每个代理路径在 OpenAPI 中有条目。
- 业务规则若膨胀：迁到 Python 或独立 Java 模块，并 **用契约** 与网关对接。

### 3.5 卫生与历史包袱

- **备份目录**（如 `shadowlink-web.bak-*`）：移出主仓、或 `archive/` 并 README 标明「只读存档」，避免新同事误改。
- **重复文档**：合并「仅 copy」的架构 md，保留带日期的决策到 `docs/adr/`。

### 3.6 分阶段落地顺序（执行建议）

1. **盘点**：列出前端实际调用的所有 `path`（含网关前缀），与 Python `include_router` 对照，差集记入 OpenAPI backlog。  
2. **建立 `contracts/`**：先写 SSE 文档 + 第一份 OpenAPI（可从 FastAPI 导出或手写核心路径）。  
3. **CI 轻量门禁**：合并前检查 OpenAPI 是否与手写 breaking 说明一致（后续可加 diff 工具）。  
4. **Python 端口化**：RAG / Memory / Brainstorm 逐块抽 Port + fake 实现，保证无密钥环境可跑最小集成。  
5. **目录搬迁**：小步移动文件，每步保持可运行；大搬家单独 PR。

---

## 四、给协作者的注意点

### 4.1 谁改什么、依赖什么

| 角色 | 主要改动范围 | 必须阅读的契约 |
|------|----------------|------------------|
| 前端 | `shadowlink-web` | OpenAPI、SSE/WS 文档、JSON Schema（模式与 DTO） |
| 网关 / Java | `shadowlink-server` | OpenAPI（对外路径）、与 Python 对齐的转发路径 |
| Agent | `shadowlink-ai/app/agent` | SSE 事件、Agent REST、内部 Port |
| Brainstorm | `shadowlink-ai/app/agent/brainstorm` 等 | Brainstorm API/事件、与 Agent 的 Port |
| RAG | `shadowlink-ai` RAG 相关 | `/v1/rag`、proto `rag_service`（若在用）、Schema |
| 模式 / 主题 | 前端 theme + 后端 mode 解析 | 模式 JSON Schema |
| DevOps | `deploy/`、配置 | `env.md` |

### 4.2 修改接口协议时必须做的事（检查清单）

**REST / OpenAPI**

1. 先更新 `contracts/openapi/`（或约定位置的 YAML），再改 Java/Python 实现。  
2. PR 描述中写清：**破坏性变更？** 客户端是否需要同步发布？  
3. 若路径或 `ApiResult` 形状变化：同步更新 `shadowlink-web/src/services/` 与相关 `types`。  
4. 版本策略：优先 **新增** `v2` 路径或 **可选字段**；避免静默删字段。

**SSE**

1. 更新 `contracts/streaming-agent-sse.md`（事件名、字段、示例）。  
2. 同步前端解析逻辑与类型。  
3. 若网关仅转发事件名：确认网关 **不吞掉** `event` 名称。

**JSON Schema（模式 / Brainstorm / RAG）**

1. 提升 `schema_version` 或采用新文件名版本。  
2. 前端校验与后端校验 **同一 schema**（或后端为权威，前端仅 UX 提示）。  
3. 文档中说明迁移：旧配置如何映射到新配置。

**Protobuf / gRPC**

1. 只改 `.proto` 并重新生成代码；禁止只改生成代码。  
2. 破坏性变更走版本协商或服务并行期。  
3. PR 附 **兼容性说明**（谁依赖该 RPC）。

**环境变量**

1. 更新 `contracts/env.md` 与团队可见的 `.env.example`。  
2. 部署仓库（docker-compose）默认值同步。

### 4.3 PR 与沟通习惯

- **契约先行**：接口讨论以 OpenAPI / md / proto diff 为准，减少口头约定。  
- **小而频**：单 PR 聚焦一个功能域；目录大搬迁单独 PR。  
- **可运行**：合并前至少本地验证：前端 → 网关 → Python 主路径（或文档说明例外原因）。  
- **模块负责人**：建议在 README 或 `docs/MODULE_OWNERS.md` 中维护「找谁」列表（可与本文同步更新）。

### 4.4 前端「完全解耦」的验收标准

- 构建产物不依赖本仓库外未声明的后端路径；仅 `VITE_*` 或等价配置指向网关。  
- 所有请求路径在 OpenAPI 中有定义或与网关文档一致。  
- 流式协议以 `contracts` 文档为准可单独 mock（便于 UI 开发与联调分离）。

---

## 五、文档维护

- **本文**：随模块划分与契约目录落地情况迭代；重大决策可拆短 ADR 指向本文相关章节。  
- **与现有文档关系**：仓库中其他架构文档可保留历史背景；**对外协作与接口变更** 以 `contracts/` + 本文第四节为执行准绳。

---

*初版撰写：用于模块化整理与多人协作；后续请在建立 `contracts/` 后将文中「待建」路径替换为真实文件链接并在 README 中增加入口。*
