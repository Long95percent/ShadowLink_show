# 前端请求的走向（开发代理）

本地开发时，`shadowlink-web` 的 Vite 配置会把不同路径转到不同服务（见 `shadowlink-web/vite.config.ts`）。

## 路径规则（记这三条就够）

| 浏览器里请求的前缀 | 转到哪里 | 典型用途 |
|--------------------|----------|----------|
| `/api/ai/...` | Java 网关（默认 `localhost:8080`） | Agent **SSE 流式** 等（网关再转发到 Python） |
| `/api/...`（但不含上面） | Java 网关 | 会话、设置代理等 |
| `/v1/...` | Python AI（默认 `localhost:8000`） | 直连 AI：RAG、部分 settings、健康检查等 |

## Agent 流式（当前常用）

- 前端：`POST /api/ai/agent/stream`，`Accept: text/event-stream`
- 网关转发到 Python：`POST /v1/agent/stream`（请求体 JSON 与 `AgentRequest` 一致，见 OpenAPI）

非流式聊天若走网关，以实际 `ChatProxyController` 等代码为准；**契约以本目录 OpenAPI + SSE 文档为对齐目标**。

## 改网关或代理时要注意

- 改了路径或端口：更新 **`env.md`** 和本文。
- 改了 SSE 事件：更新 **`streaming-agent-sse.md`**，并通知前端同事。
