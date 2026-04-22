# Agent SSE 流式协议说明

## 连接

- **方法**：`POST`
- **响应**：`Content-Type: text/event-stream`
- **前端入口（经网关）**：`POST /api/ai/agent/stream`（见 `gateway-frontend.md`）
- **Python 路径**：`POST /v1/agent/stream` 或 `POST /v1/agent/chat/stream`（两者在服务端等价支持）

请求体为 JSON，字段与 **`AgentRequest`** 一致（见 `openapi/shadowlink-ai-v1.yaml`），至少包含：`session_id`、`message`；常用还有 `mode_id`、`context` 等。

## SSE 帧格式

每一帧包含：

- **event**（事件名）：字符串，见下表。
- **data**：**一整段 JSON 字符串**（不是多层 SSE）。解析时先 `JSON.parse(data)`。

Python 侧每条业务事件里，`data` 解析后是 **`StreamEvent`** 的 JSON（见 `app/models/common.py`）：

- `event`：事件类型（与外层 SSE 的 `event` 一般一致）
- `data`：具体载荷（字典，随事件变化）
- `session_id`：会话 id
- `step_id`：可选
- `timestamp`：毫秒时间戳

另外会先发 **`heartbeat`**，用于确认连接正常（`data` 内同样是包装后的 JSON）。

## 事件名一览（与代码枚举对齐）

下列与 `StreamEventType`（`app/models/common.py`）一致，实际流里还可能出现路由/实现细节中的其它名称；**若发现文档没有的 event，以运行日志与代码为准并补文档**。

| event | 含义（简述） |
|-------|----------------|
| `heartbeat` | 心跳 |
| `token` | 模型输出分片 |
| `thought` | 推理/思考文本 |
| `action` | 动作描述 |
| `observation` | 观察结果 |
| `plan` | 计划 |
| `step_start` | 步骤开始 |
| `step_result` | 步骤结果 |
| `tool_call` | 工具调用 |
| `tool_result` | 工具返回 |
| `rag_context` | RAG 上下文 |
| `error` | 错误 |
| `done` | 结束 |
| `agent_speak` | Agent 发言（如多角色场景） |
| `idea_created` | 头脑风暴相关 |
| `phase_change` | 阶段变化 |
| `brainstorm_done` | 头脑风暴结束 |

## 修改本协议时

1. 改 `app/models/common.py` 里的 `StreamEventType` 或序列化逻辑 → **必须**更新本文件。
2. 改前端解析（如 `sse.ts`、`useAgent`）→ PR 里引用本文件章节。
3. 网关只转发时：不要改事件名；若必须改，三人同步 + 更新本文件。
