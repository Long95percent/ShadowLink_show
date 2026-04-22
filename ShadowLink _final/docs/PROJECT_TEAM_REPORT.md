# ShadowLink 小组整理报告（项目结构 · 分工说明 · 接口入口）

> 面向：**初级开发者**，以 **功能开发** 为主。  
> **未改任何业务核心代码**（`shadowlink-ai/app` 内编排逻辑、`shadowlink-web/src` 内页面逻辑等保持原样）；本次只 **新建 `contracts/` 契约文档** 与本报告，方便以后对齐接口。

---

## 一、项目结构（你们平时会碰到的目录）

仓库是 **一个大项目里装多个子工程**（monorepo），先记住这几块即可：

```text
ShadowLink _final/
├── contracts/                 ← 【新建】接口与流程说明，小组对齐用
│   ├── README.md
│   ├── openapi/shadowlink-ai-v1.yaml   # Python AI 主要 HTTP 路径
│   ├── streaming-agent-sse.md          # Agent 流式事件说明
│   ├── gateway-frontend.md             # 前端请求走网关还是直连 Python
│   ├── env.md                          # 端口与环境（无密钥）
│   ├── feature-design-workflow.md      # 加功能时怎么一起设计
│   └── schemas/README.md               # 以后放 JSON 字段约定
├── docs/                      # 其它设计文档
│   ├── MODULARIZATION_AND_COLLABORATION.md  # 更细的协作与改接口清单
│   └── PROJECT_TEAM_REPORT.md             # 本报告
├── shadowlink-web/            # 前端（React + Vite）
├── shadowlink-ai/             # Python：Agent、RAG、MCP、文件、设置 API
├── shadowlink-server/         # Java：网关、会话、认证等
├── shadowlink-electron/       # 桌面壳（按需）
├── proto/                     # gRPC / protobuf（服务间强类型，进阶再用）
├── deploy/                    # Docker 等部署
└── config/                    # 配置模板示例
```

**不用一次全背下来**：各人重点看自己那块目录 + **`contracts/`**。

---

## 二、三个人怎么分工（没有第四岗）

你们是 **三个人**，建议固定三种 **侧重点**：

| 同事 | 主要战场 | 日常一句话 |
|------|-----------|------------|
| **A · 前端** | `shadowlink-web/` | 页面、交互、调接口、对齐 SSE/REST |
| **B · Agent** | `shadowlink-ai/app/agent/` 等 | 对话策略、工具、流式事件、与 Brainstorm 相关编排 |
| **C · RAG** | `shadowlink-ai/app/rag/`、`app/api/v1/rag_router.py` 等 | 检索、入库、索引、给 Agent/接口稳定返回 |

**「功能设计」不是第四个人**，而是 **每次加功能时三个人都要做的一步**：先想清楚数据流、**先改 `contracts/` 再写代码**。具体步骤见：`contracts/feature-design-workflow.md`。

---

## 三、给前端同事（A）的说明

### 你要记住的

1. **所有请求** 尽量走 **`shadowlink-web/src/services/`** 里封装好的方法，不要到处散写 `fetch`。
2. **路径别猜**：开发时  
   - Agent **流式** 常走 **`/api/ai/...`**（先到 Java 网关）；  
   - 很多 AI 能力也可走 **`/v1/...`**（Vite 直接代理到 Python）。  
   对照 **`contracts/gateway-frontend.md`** 和 **`vite.config.ts`**。
3. **流式**：事件名、`data` 怎么解析，看 **`contracts/streaming-agent-sse.md`**，不要只问 Agent 同事口头约定。

### 改接口时你要做什么

- 后端字段变了：**先看 `contracts/openapi/...` 或 SSE 文档有没有更新**；再改自己的 TypeScript 类型和解析。
- 你改了 UI 需要新数据：**在群里说一句，并把希望的路径/字段写到 `contracts`（可让 Agent/RAG 同事补 OpenAPI）**。

---

## 四、给 Agent 同事（B）的说明

### 你要记住的

1. 入口多在 **`shadowlink-ai/app/api/v1/agent_router.py`**，真正逻辑在 **`app/agent/`**（engine、react、brainstorm 等）。
2. **流式事件** 的类型在 **`app/models/common.py`** 的 `StreamEventType`。加新事件 = **改代码 + 改 `contracts/streaming-agent-sse.md`**。
3. `AgentRequest` / `AgentResponse` 在 **`app/models/agent.py`**；和 OpenAPI 对齐看 **`contracts/openapi/shadowlink-ai-v1.yaml`**。

### 改接口时你要做什么

- 新增或修改 HTTP/SSE：**先更新契约文档，再改路由与序列化**。
- 若 Brainstorm 和普通聊天共用事件：**在 SSE 文档里写清楚**，避免前端猜。

---

## 五、给 RAG 同事（C）的说明

### 你要记住的

1. HTTP 入口：**`shadowlink-ai/app/api/v1/rag_router.py`**，前缀 **`/v1/rag`**（见 `app/main.py`）。
2. 请求/响应形状：**`app/models/rag.py`**；OpenAPI 摘要：**`contracts/openapi/shadowlink-ai-v1.yaml`** 里 `rag` 部分。
3. **尽量不要** 把「内部 chunk 存储结构」直接暴露给前端；对外字段以契约为准，方便以后换实现。

### 改接口时你要做什么

- 改 `RAGRequest` / `RAGResponse` 字段：**同步改 OpenAPI + 通知 Agent（若编排里用到了）+ 若有前端展示则通知前端**。

---

## 六、「功能设计」怎么做（三个人都要会）

新功能往往 **既要动界面，又要动后端**。建议固定习惯：

1. 用 **`contracts/feature-design-workflow.md`** 里的检查单（谁提需求 → 画数据流 → **先改 contracts** → 再分工写代码 → 短联调）。
2. 宁可 **多写一个 md 小节**，也不要三个人各记一版接口。

更完整的「改协议时要干嘛」见：**`docs/MODULARIZATION_AND_COLLABORATION.md`** 第四节。

---

## 七、运维与部署（一个大模块，暂不列入三人分工）

这一块 **整组都要知道「存在」**，但 **不要求专人负责**；需要上线或搭环境时再一起看。

| 内容 | 在哪看 |
|------|--------|
| 本地端口、服务怎么起 | **`contracts/env.md`**、`shadowlink-ai/README.md`、各子项目 README |
| Docker / 编排 | **`deploy/`** |
| 健康检查 | Python：`GET /health`、`GET /ready`（契约里已写） |
| 监控示例 | **`deploy/prometheus/`** |

**原则**：平时 **功能开发** 以 `contracts` + 三人分工为主；运维文档随部署变更 **偶尔更新** 即可。

---

## 八、本次整理「完成了什么」

| 项 | 说明 |
|----|------|
| 接口文档 | 新建 **`contracts/openapi/shadowlink-ai-v1.yaml`**（与当前 FastAPI 路由对齐的 HTTP 草稿） |
| 流式说明 | **`contracts/streaming-agent-sse.md`**（事件名与解析约定） |
| 前端走网关 | **`contracts/gateway-frontend.md`** |
| 环境 | **`contracts/env.md`** |
| 新功能流程 | **`contracts/feature-design-workflow.md`** |
| 协作细则 | 仍见 **`docs/MODULARIZATION_AND_COLLABORATION.md`** |
| 业务代码 | **未修改**（保持原仓库行为不变） |

---

## 九、接下来你们可以怎么做（可选）

1. 第一次联调前：**三个人一起打开 `contracts/README.md`**，各读自己相关的一页。  
2. 下一个功能：**严格试一次「先改契约再写代码」**。  
3. 若希望从 OpenAPI **自动生成前端类型**：以后再接工具链即可，不着急。

---

*报告与 `contracts/` 为小组内部对齐用；与代码不一致时以运行服务为准，并尽快把文档改回一致。*
