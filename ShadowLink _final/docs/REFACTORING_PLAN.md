# ShadowLink 架构梳理与解耦计划

> Version 1.0 | 2026-04-21

---

## 目标

把当前"能跑但耦合"的状态，演进为**职责清晰、接口规范、可独立开发部署**的架构。

---

## Phase 1：服务边界澄清（1 周）

### 1.1 确立三层调用链

```
前端 ──HTTP/SSE──▶ Java 后端 ──REST──▶ Python AI
                 （唯一入口）        （纯 AI 能力）
```

**动作：**
- [ ] 移除 Nginx 中前端直连 Python 的路由规则
- [ ] 所有 AI 请求统一经 Java Gateway 代理（鉴权 + 审计 + 消息持久化在一处完成）
- [ ] Python 服务仅暴露内网端口，不对外开放

### 1.2 砍掉 gRPC 双通道

当前 REST + gRPC 并存，但 gRPC 未实际使用。

**动作：**
- [ ] 移除 `shadowlink-ai-bridge` 中 gRPC 相关代码
- [ ] 移除 `proto/` 目录
- [ ] 统一用 REST + SSE 通信

---

## Phase 2：Java 后端模块合并（1 周）

### 当前 8 模块 → 目标 4 模块

| 当前模块 | 归属 | 理由 |
|----------|------|------|
| common | **保留** | 公共 DTO |
| auth | **保留** | 独立认证域 |
| session + business | **合并为 `core`** | 都是业务 CRUD，分开无意义 |
| ai-bridge + gateway | **合并为 `ai-proxy`** | 都是转发 Python，分层多余 |
| websocket | **并入 `ai-proxy`** | 代码极少，不值得独立模块 |
| starter | **保留** | 启动入口 |

**动作：**
- [ ] 将 session + business 代码移入新建的 `shadowlink-core`
- [ ] 将 ai-bridge + gateway + websocket 代码移入 `shadowlink-ai-proxy`
- [ ] 更新 Maven pom 依赖关系
- [ ] 验证 Spring Boot 自动配置不受影响

---

## Phase 3：前后端接口契约规范（1 周）

### 3.1 API 契约自动生成

**动作：**
- [ ] Java 端启用 SpringDoc (OpenAPI 3.0) 自动生成 API 文档
- [ ] 用 `openapi-typescript-codegen` 从 OpenAPI spec 自动生成前端 TypeScript 类型 + API 客户端
- [ ] 前端移除手动维护的 `types/` 和 `services/api.ts` 中的重复定义

### 3.2 统一响应格式

```json
{
  "code": 200,
  "data": { ... },
  "message": "ok",
  "timestamp": 1713700000
}
```

**动作：**
- [ ] Java 端统一 `Result<T>` 包装
- [ ] 前端 Axios 拦截器统一解包 + 错误处理
- [ ] SSE 事件类型枚举化：`thought | action | observation | token | done | error`

---

## Phase 4：前端状态解耦（1 周）

### 4.1 Store 拆分原则

| Store | 职责 | 对外接口 |
|-------|------|----------|
| authStore | 登录态 / Token | `isLoggedIn`, `token`, `login()`, `logout()` |
| sessionStore | 会话列表 / 当前会话 / 消息 | `sessions`, `currentMessages`, `send()` |
| agentStore | Agent 执行状态 (thought/plan) | `status`, `thoughts`, `plan` |
| ambientStore | 工作模式 / 主题 | `currentMode`, `switchMode()` |
| settingsStore | 用户偏好 | `llmConfig`, `uiConfig` |

**动作：**
- [ ] 审计现有 Store，合并碎片化状态
- [ ] 用 TanStack Query 管理服务端状态（会话列表/消息），Zustand 仅管客户端状态
- [ ] SSE 事件解析逻辑从组件移到独立的 `agentStreamService`

### 4.2 组件解耦

- [ ] `ChatPanel` 拆分：`MessageList`（纯展示）+ `InputArea`（输入）+ `StreamHandler`（SSE 处理）
- [ ] `AgentPanel` 拆分：`ThoughtProcess`（推理链）+ `PlanProgress`（计划进度）+ `ToolCallViewer`（工具调用）
- [ ] 移除组件中直接的 `fetch` / `axios` 调用，统一走 hooks

---

## Phase 5：Python AI 服务整理（1 周）

### 5.1 接口精简

当前 Python 暴露了过多的 HTTP 端点（agent / rag / mcp / file / settings / system / health），但实际只有 Java 后端调用。

**动作：**
- [ ] 仅保留 Java 需要的接口：`/v1/agent/stream`, `/v1/agent/chat`, `/v1/rag/query`, `/v1/rag/ingest`, `/v1/rag/indices`, `/health`
- [ ] 移除 `settings_router`, `system_router`, `file_router`（这些功能应由 Java 端管理）
- [ ] MCP 接口保留但标记为内部接口

### 5.2 Agent 引擎简化

**动作：**
- [ ] 移除未实际使用的 Supervisor 策略（当前只有 Direct 和 ReAct 在用）
- [ ] 简化 TaskComplexityRouter — 只保留关键词规则 + 模式覆盖，移除过度设计的分类逻辑
- [ ] Memory 模块：保留 short_term，episodic/long_term/semantic 标记为实验性

---

## Phase 6：配置统一 & 部署优化（3 天）

**动作：**
- [ ] 建立 `.env` 作为单一配置源，Java / Python / Docker 均从环境变量读取
- [ ] 移除 `config/` 目录的冗余配置文件
- [ ] Docker Compose 中用 `env_file` 统一注入
- [ ] Nginx 配置简化（移除直连 Python 的路由后大幅精简）

---

## 执行优先级

```
Phase 1 (服务边界)  ████████████  ← 最高优先，解决架构混乱根因
Phase 2 (模块合并)  ████████████  ← 减少维护成本
Phase 3 (API 契约)  ██████████    ← 前后端协作效率
Phase 4 (前端解耦)  ██████████    ← 可独立并行做
Phase 5 (AI 精简)   ████████      ← 可独立并行做
Phase 6 (配置统一)  ██████        ← 收尾
```

**建议 Phase 4 和 Phase 5 并行推进**，因为前端和 AI 服务改动互不依赖。

---

## 预期收益

| 改进 | 效果 |
|------|------|
| 调用链清晰 | 所有请求 前端→Java→Python，排查问题不再跳服务 |
| 模块 8→4 | Maven 构建快 50%，新人上手门槛降低 |
| 类型自动生成 | 前后端接口变更自动同步，消灭手动维护的类型偏移 |
| Store 分治 | 状态可预测，组件可独立测试 |
| Python 接口精简 | 攻击面缩小，维护成本降低 |
| 配置单源 | 改一处生效全局，不再四处找配置 |
