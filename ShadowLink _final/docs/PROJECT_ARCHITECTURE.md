# ShadowLink 项目架构总览

> Version 2.0 | 2026-04-21 | 基于源码实际梳理

---

## 一、项目定位

ShadowLink 是一个 **多模式 AI 工作台**，支持对话、Agent 推理、RAG 知识库、多人头脑风暴等场景。采用 Monorepo 组织，前后端分离 + AI 服务独立部署。

---

## 二、仓库结构

```
ShadowLink/
├── shadowlink-web/        # React 前端 (Vite + TypeScript + Zustand)
├── shadowlink-server/     # Java 后端 (Spring Boot 3 + MyBatis-Plus)
│   ├── shadowlink-common      # 公共 DTO / 工具
│   ├── shadowlink-auth        # JWT 认证
│   ├── shadowlink-core        # 会话管理 + 工作模式 (session + business)
│   ├── shadowlink-ai-proxy    # AI 代理层 (SSE 网关 + REST 桥接 + WebSocket)
│   └── shadowlink-starter     # 启动入口 & 自动配置
├── shadowlink-ai/         # Python AI 服务 (FastAPI + LangGraph)
├── shadowlink-electron/   # Electron 桌面壳 (可选)
├── deploy/                # Docker Compose + Nginx
├── contracts/             # API 契约 & 功能规格
└── docs/                  # 文档
```

---

## 三、服务架构

```
  浏览器 / Electron
       │ HTTP + SSE
       ▼
    Nginx (:80)
       │
       ▼
  Java (:8080)  ──REST──▶  Python (:8000)
   认证/会话/                Agent 引擎
   模式管理/                 RAG 管道
   SSE 代理                  工具注册
    │                        LLM 多供应商
    ▼                          │
  MySQL + Redis                ▼
                          FAISS + LLM API
```

**核心数据流（对话）：**
1. 前端 POST `/api/ai/agent/stream` → Nginx → Java Gateway
2. Java 存用户消息 → 转发至 Python `/v1/agent/stream`
3. Python 执行 Agent 推理，SSE 回流事件（thought/action/token/done）
4. Java 透传 SSE 给前端，同时收集完整回复存库

---

## 四、各层职责

### 4.1 前端 (shadowlink-web)

| 技术 | 用途 |
|------|------|
| React 18 + Vite | SPA 构建 |
| Zustand | 状态管理 (chat / agent / ambient / settings) |
| TanStack Query | 请求缓存 & 同步 |
| Tailwind CSS | 样式 |
| Socket.IO | 可选 WebSocket |

**页面：** Chat / Brainstorm / Knowledge / Settings

### 4.2 后端 (shadowlink-server)

| 模块 | 职责 |
|------|------|
| auth | JWT 发放 / 刷新 / 登出 |
| core | 会话 CRUD、消息持久化、工作模式配置 |
| ai-proxy | SSE 透传代理、REST 桥接、WebSocket 推送、RAG/文件代理 |

**关键中间件：** Resilience4j 限流 (10 req/min) + 熔断 (50% 阈值)

### 4.3 AI 服务 (shadowlink-ai)

| 模块 | 职责 |
|------|------|
| agent/engine | 任务复杂度路由 → 策略分发 (Direct/ReAct/PlanExec/Supervisor/Brainstorm) |
| agent/strategies | 五种执行策略实现 |
| agent/memory | 短期 / 长期 / 情景记忆（语义记忆实验性，暂未接入） |
| rag/ | 9 步 RAG 管道 (检索 → 重排 → 质量门控 → 生成) |
| tools/ | 工具注册 (知识搜索 / Web搜索 / 代码执行 / 文件操作) |
| llm/ | 多供应商适配 (OpenAI / DeepSeek / Ollama / Anthropic) |
| mcp/ | MCP 协议适配器 |
| file_processing/ | 多格式文档解析 (PDF / DOCX / XLSX / PPTX) |

### 4.4 Electron (可选)

- 主窗口加载 React SPA
- 全局快捷键 Alt+Space 唤起快捷助手
- 系统托盘 + 剪贴板桥接

---

## 五、数据模型

| 表 | 用途 |
|----|------|
| user | 用户认证 |
| work_mode | 工作模式配置 (含 system_prompt / tools_config / rag_config) |
| chat_session | 会话元数据 (关联 user + mode) |
| chat_message | 消息记录 (role / content / metadata) |
| knowledge_document | RAG 文档索引元数据 |
| agent_execution_log | Agent 执行追踪 |
| rag_trace_log | RAG 管道追踪 |

**存储：** MySQL (生产) / H2 (开发) | Redis (缓存/限流) | FAISS (向量索引，按 mode 分区)

---

## 六、部署

- **开发：** `docker-compose.dev.yml` — H2 内存库 + 热重载
- **生产：** `docker-compose.yml` — MySQL + Redis + Nginx 反代
- **资源限制：** Java 1.5G / Python 2G / MySQL 512M

---

## 七、已完成的架构改进

1. ~~**前端直连 AI 链路**~~ — 已修复：所有请求统一经 Java 代理（Phase 1）
2. ~~**模块过度拆分**~~ — 已修复：8 模块合并为 5 模块（Phase 2）
3. ~~**gRPC 空壳代码**~~ — 已清除：proto 目录和全部 gRPC 依赖已移除（Phase 1）
4. ~~**API 契约不一致**~~ — 已修复：Java/Python/前端 Result 格式统一 + OpenAPI 配置（Phase 3）
5. ~~**AI 服务死代码**~~ — 已清除：3 个占位策略 + 3 个 stub 端点已删除，SemanticMemory 降级为实验性（Phase 5）
6. ~~**前端 store 导出遗漏**~~ — 已修复：brainstormStore 补充到 barrel 文件（Phase 4）
7. ~~**配置分散**~~ — 已修复：`deploy/.env` 作为唯一配置源，变量名统一，死配置（gRPC/VITE）清除，文件上传限制对齐（Phase 6）

## 八、待解决的架构问题

1. **前端类型手动维护** — 无 OpenAPI 自动生成前端类型（Knife4j 已就绪，可后续对接 codegen）
