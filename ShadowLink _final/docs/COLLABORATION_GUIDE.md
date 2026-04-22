# ShadowLink 多人协作开发规范

> Version 1.0 | 2026-04-21

---

## 一、团队分工 & 模块归属

| 角色 | 人数 | 负责模块 | 核心职责 |
|------|------|----------|----------|
| **前端工程师** | 1 | `shadowlink-web/` | UI 组件、状态管理、SSE 消费、类型定义 |
| **后端工程师** | 1 | `shadowlink-server/` | Java 模块、Session/Auth、AI 代理层、数据库 |
| **AI-Agent** | 1 | `shadowlink-ai/app/agent/` | Agent 策略、Memory 系统、LangGraph 编排 |
| **AI-RAG** | 1 | `shadowlink-ai/app/rag/` + `app/file_processing/` | RAG 管道、文档解析、向量索引 |
| **AI-Infra** | 1 | `shadowlink-ai/app/llm/` + `app/tools/` + `app/mcp/` | LLM 适配、工具注册、MCP 协议 |

### 跨界规则

- **谁拥有路由，谁维护契约**：Python router 的请求/响应模型由对应 AI 工程师维护，Java proxy controller 由后端维护，TypeScript types 由前端维护
- **改别人模块 → 先开 Issue 讨论**，不要直接提 PR
- **共享文件**（`contracts/`、`deploy/`、`docs/`）任何人可改，但必须通知相关方

---

## 二、分支策略

采用 **主干开发 + 短命特性分支** 模式：

```
master (保护分支，始终可部署)
  ├── feat/web-dark-mode          ← 前端
  ├── feat/session-pagination     ← 后端
  ├── feat/agent-reflexion        ← AI-Agent
  ├── fix/rag-rerank-score        ← AI-RAG
  └── chore/upgrade-langchain     ← AI-Infra
```

### 命名规范

```
feat/<模块>-<简述>     # 新功能
fix/<模块>-<简述>      # Bug 修复
refactor/<模块>-<简述> # 重构
chore/<简述>           # 构建/配置/文档
```

### 规则

| 规则 | 说明 |
|------|------|
| 分支生命周期 | ≤ 3 天，超过必须拆分或 rebase |
| 合并方式 | Squash Merge 到 master |
| 合并前检查 | 通过 CI + 至少 1 人 Code Review |
| master 保护 | 禁止直接 push，必须走 PR |
| Commit 格式 | `type(scope): description`，如 `feat(agent): add reflexion self-critique` |

### Commit type 速查

```
feat     新功能
fix      Bug 修复
refactor 重构（不改功能）
perf     性能优化
test     测试
docs     文档
chore    构建/CI/配置
```

---

## 三、API 契约协议

### 3.1 契约优先原则

**新功能或接口变更的流程**：

```
1. 发起人在 contracts/ 中修改或新增契约文档
2. 相关方 Review 契约 PR（前端看请求/响应格式，后端看路由，AI 看模型）
3. 契约 PR 合入后，各方独立实现
4. 实现完成 → 联调 → 合入 master
```

### 3.2 现有契约文件

| 文件 | 内容 | 维护者 |
|------|------|--------|
| `contracts/openapi/shadowlink-ai-v1.yaml` | Python API 路径和模型 | AI 工程师 |
| `contracts/streaming-agent-sse.md` | SSE 事件格式 | AI-Agent + 前端 |
| `contracts/gateway-frontend.md` | 前端路由映射 | 后端 + 前端 |
| `contracts/env.md` | 环境变量说明 | 后端 |

### 3.3 响应格式（三方统一）

所有接口返回 `Result<T>` 包装：

```json
{
  "success": true,
  "code": 200,
  "message": "ok",
  "data": { ... },
  "timestamp": 1713686400000
}
```

- Java: `com.shadowlink.common.result.Result<T>`
- Python: `app.models.common.Result[T]`
- TypeScript: `ApiResult<T>` in `src/types/api.ts`

### 3.4 SSE 事件类型（前端-AI 共同契约）

| 事件 | 触发方 | 消费方 | 用途 |
|------|--------|--------|------|
| `token` | AI | 前端 | 流式文本片段 |
| `thought` | AI | 前端 | Agent 思考过程 |
| `action` / `tool_call` / `tool_result` | AI | 前端 | 工具调用链路 |
| `plan` / `step_start` / `step_result` | AI | 前端 | Plan-Execute 进度 |
| `rag_context` | AI | 前端 | RAG 检索结果注入 |
| `agent_speak` / `idea_created` / `phase_change` / `brainstorm_done` | AI | 前端 | Brainstorm 模式 |
| `error` | AI | 前端 | 执行错误 |
| `done` | AI | 前端 | 执行完成（含 strategy/token 统计） |
| `heartbeat` | AI/Java | 前端 | 连接保活 |

**添加新事件类型时**：必须同时更新 Python `StreamEventType` 枚举和 TypeScript `StreamEventType` 类型，提交到同一个 PR。

---

## 四、模块依赖规则

### 4.1 Java 模块（5 模块）

```
shadowlink-starter    → 组装入口，引用所有模块
shadowlink-ai-proxy   → 依赖 common + core
shadowlink-core       → 依赖 common
shadowlink-auth       → 依赖 common
shadowlink-common     → 零依赖（DTO / 工具 / Result）
```

**禁止**：common 依赖任何业务模块；core 和 auth 互相依赖；ai-proxy 绕过 core 直接操作数据库。

### 4.2 Python 模块

```
app/api/v1/routers/   → 调用 engine / rag / tools
app/agent/            → 调用 llm / tools / memory
app/rag/              → 调用 llm / file_processing
app/llm/              → 零业务依赖（纯 LLM 客户端）
app/tools/            → 独立工具实现
app/models/           → 共享数据模型（任何模块可引用）
```

**禁止**：router 直接调用 LLM 客户端（必须通过 engine 或 rag）；agent 直接调用 rag（通过 tools 的 KnowledgeSearchTool 间接调用）。

### 4.3 前端 Store

```
chat-store       → 会话和消息状态
agent-store      → Agent 执行状态
ambient-store    → 工作模式和主题
settings-store   → 全局设置
brainstorm-store → 头脑风暴
```

**禁止**：store 之间直接 import。跨 store 通信通过 React 组件层或 hook 层协调。

---

## 五、开发工作流

### 5.1 日常开发循环

```
1. git checkout master && git pull
2. git checkout -b feat/xxx
3. 编码 + 本地测试
4. git push -u origin feat/xxx
5. 创建 PR → 指定 Reviewer
6. Review 通过 → Squash Merge
7. 删除远程分支
```

### 5.2 Code Review 规则

| PR 类型 | Reviewer |
|---------|----------|
| 前端代码 | 后端工程师（看接口调用是否正确） |
| 后端代码 | 前端 或 AI（看接口是否符合契约） |
| AI 代码 | 另一位 AI 工程师（交叉 Review） |
| 契约变更 | **所有相关方**必须 Review |
| 配置/部署 | 后端工程师 Review |

### 5.3 PR 模板

```markdown
## 变更类型
- [ ] 新功能
- [ ] Bug 修复
- [ ] 重构
- [ ] 配置/部署

## 变更内容
<!-- 1-3 句话说明改了什么、为什么改 -->

## 影响范围
<!-- 列出受影响的模块和接口 -->

## 测试方式
<!-- 如何验证这个变更是正确的 -->

## 契约变更
<!-- 如果修改了接口，列出变更的端点和字段 -->
- [ ] 已更新 contracts/ 文档
- [ ] 已通知相关方
```

---

## 六、环境搭建

### 6.1 本地开发（推荐）

各模块独立启动，不需要 Docker：

| 服务 | 启动命令 | 端口 | 前置条件 |
|------|----------|------|----------|
| **Java** | `cd shadowlink-server && mvn spring-boot:run -pl shadowlink-starter` | 8080 | JDK 21 + Maven。dev profile 默认用 H2 内存库，无需 MySQL/Redis |
| **Python** | `cd shadowlink-ai && uvicorn app.main:app --reload --port 8000` | 8000 | Python 3.10+ + `pip install -r requirements.txt`。需配置 `.env`（LLM API Key） |
| **前端** | `cd shadowlink-web && npm install && npm run dev` | 5173 | Node 20+。Vite 自动代理 `/api` → `localhost:8080` |

### 6.2 Docker 全栈

```bash
cd deploy
cp .env.example .env   # 编辑 LLM_API_KEY 等
docker compose up -d --build
# 访问 http://localhost
```

### 6.3 配置文件位置

| 用途 | 文件 | 说明 |
|------|------|------|
| Docker 部署配置 | `deploy/.env` | **唯一配置源**，所有服务从此读取 |
| Python 本地开发 | `shadowlink-ai/.env` | LLM Key 等本地覆盖 |
| Java 本地开发 | `application-dev.yml` | H2 + 无 Redis，无需额外配置 |

---

## 七、跨角色协作场景

### 场景 A：前端需要新接口

```
1. 前端工程师 → 在 contracts/ 写接口规格（路径、请求体、响应体）
2. 后端工程师 → Review 并确认是否需要 Java proxy
3. AI 工程师  → 如果涉及 AI 能力，实现 Python 端点
4. 后端工程师 → 如果需要，添加 Java proxy controller
5. 前端工程师 → 对接实现
```

### 场景 B：AI 新增 Agent 策略

```
1. AI-Agent   → 在 app/agent/ 下实现新策略
2. AI-Agent   → 在 lifespan.py 中注册策略
3. AI-Agent   → 更新 AgentStrategy 枚举（Python）
4. 前端工程师 → 同步更新 AgentStrategy 类型（TypeScript）
5. 前端工程师 → 如果 UI 需要展示策略名，更新组件
```

### 场景 C：AI 新增 SSE 事件类型

```
1. AI 工程师  → 在 Python StreamEventType 枚举添加新值
2. AI 工程师  → 更新 contracts/streaming-agent-sse.md
3. 前端工程师 → 同步更新 TypeScript StreamEventType
4. 前端工程师 → 在 useAgent hook 中处理新事件
5. 两人在同一个 PR 或关联 PR 中提交
```

### 场景 D：后端数据库 Schema 变更

```
1. 后端工程师 → 写 SQL migration 脚本放入 deploy/scripts/
2. 后端工程师 → 更新 Java Entity + VO
3. 后端工程师 → 如果 API 响应字段变化，更新 contracts/
4. 前端工程师 → 同步更新 TypeScript 类型
```

---

## 八、代码风格约定

### 8.1 命名风格

| 语言 | 变量/字段 | 类/类型 | 文件名 | API 字段 |
|------|-----------|---------|--------|----------|
| Java | camelCase | PascalCase | PascalCase.java | camelCase (Jackson) |
| Python | snake_case | PascalCase | snake_case.py | snake_case (Pydantic) |
| TypeScript | camelCase | PascalCase | kebab-case.ts | camelCase |

**注意**：Python API 返回 snake_case（如 `session_id`），Java proxy 透传不做转换，前端 TypeScript 中用 camelCase 接收时需要在 service 层做映射。

### 8.2 各语言关键约定

**Java**：
- Lombok 注解代替手写 getter/setter
- MapStruct 做 Entity ↔ VO 转换
- Controller 不含业务逻辑，只做参数校验和调用 Service
- 统一用 `Result.ok()` / `Result.fail()` 返回

**Python**：
- Pydantic BaseModel 做请求/响应模型
- structlog 做日志（不要用 print 或标准 logging）
- async/await 全链路（不阻塞事件循环）
- 工具实现继承 `BaseTool`，通过 `ToolRegistry` 注册

**TypeScript**：
- Zustand 状态管理（不用 Redux / Context）
- TanStack Query 管理服务端状态缓存
- 类型定义集中在 `src/types/` 目录
- API 调用集中在 `src/services/` 目录，组件不直接 fetch

---

## 九、接口路由总览

### Java Gateway（前端直接调用）

| 前缀 | Controller | 模块 |
|------|-----------|------|
| `/api/auth/*` | AuthController | auth |
| `/api/sessions/*` | SessionController | core |
| `/api/modes/*` | WorkModeController | core |
| `/api/ai/agent/*` | ChatProxyController | ai-proxy |
| `/api/ai/rag/*` | RagProxyController | ai-proxy |
| `/api/ai/file/*` | RagProxyController | ai-proxy |
| `/api/settings/*` | SettingsProxyController | ai-proxy |
| `/health` | HealthController | ai-proxy |

### Python AI（Java 内部调用，前端不直连）

| 前缀 | Router | 负责人 |
|------|--------|--------|
| `/v1/agent/*` | agent_router | AI-Agent |
| `/v1/rag/*` | rag_router | AI-RAG |
| `/v1/file/*` | file_router | AI-RAG |
| `/v1/mcp/*` | mcp_router | AI-Infra |
| `/v1/settings/*` | settings_router | AI-Infra |
| `/v1/system/*` | system_router | AI-Infra |
| `/health`, `/ready` | health_router | AI-Infra |

---

## 十、发布流程

### 10.1 版本号

采用 SemVer：`MAJOR.MINOR.PATCH`

- PATCH：bug 修复、文档更新
- MINOR：新功能、新接口（向后兼容）
- MAJOR：破坏性变更（接口删除或不兼容改动）

### 10.2 发布检查清单

```
- [ ] master 分支 CI 全绿
- [ ] contracts/ 文档与实现一致
- [ ] deploy/.env.example 包含所有必要变量
- [ ] CHANGELOG 更新
- [ ] Docker 镜像构建成功
- [ ] docker compose up 能正常启动全部服务
```

---

## 十一、常见问题速查

| 问题 | 解决 |
|------|------|
| 前端调接口 404 | 检查 Vite proxy 配置（`/api` → 8080）和 Java controller 路径 |
| SSE 流断开 | 检查 Nginx 超时配置（SSE 需要 600s）和 `proxy_buffering off` |
| Java 返回的 JSON 前端解析失败 | 检查 `Result.success` 字段是否存在，`body.success` 判断逻辑 |
| Python 新端点 Java 没代理 | 需要后端在 ai-proxy 模块添加 proxy controller |
| Docker 中服务互连失败 | 用容器名（如 `shadowlink-ai:8000`），不要用 `localhost` |
| 配置变量不生效 | 检查 `deploy/.env`，确认变量名与 docker-compose.yml 中引用一致 |
