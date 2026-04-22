# ShadowLink

> 面向真实工作流的多智能体 AI 平台：把「模式上下文、策略路由、工具调用、知识检索、会话记忆」整合进一套可落地的产品闭环。

ShadowLink 是一个跨端 AI 系统，包含：

- `shadowlink-web`：Web 前端（聊天、Agent 可观测面板、Brainstorm 圆桌、知识库与设置）
- `shadowlink-server`：Java 网关（统一入口、鉴权与会话持久化）
- `shadowlink-ai`：Python 智能体服务（ReAct / Plan-Execute / Supervisor / Brainstorm、RAG、分层记忆、工具系统）
- 根目录桌面链路（PyQt + 本地 RAG/历史模块）与兼容层模块

---

## 为什么是 ShadowLink

### 核心设计思想

ShadowLink 不把 AI 做成“单轮聊天框”，而是做成“可执行的工作模式系统”：

1. **任务复杂度驱动策略选择**：同一个入口下，自动在 Direct / ReAct / Plan-Execute / Multi-Agent 间切换。  
2. **模式驱动上下文编排**：工作模式绑定系统提示词、工具偏好、知识范围与会话语义。  
3. **可观测执行而非黑盒回复**：流式输出不仅有 token，还有 thought/plan/tool/rag 事件。  
4. **记忆 + 检索双轮驱动**：短期上下文、长期记录、情景经验、语义结构与 RAG 配合。  
5. **工程边界清晰**：Java 负责入口、安全、会话；Python 负责 Agent 与推理；前端负责体验编排。

### 创新点与闪光点

- **复杂度路由引擎**：按任务复杂度自动选择执行策略，减少“低难度任务过度调度”。  
- **请求级 LLM 配置覆盖**：同一会话可临时切换模型提供商与参数，无需重启服务。  
- **执行器实例隔离**：每次请求新建执行器并注入上下文工具，降低多会话状态串扰风险。  
- **SSE 全链路可观测**：前端同时呈现 token、思考、计划、工具、RAG 证据与执行状态。  
- **头脑风暴专用策略**：支持多角色分阶段讨论（发散/收敛）与结果导出，适合创意协作。  
- **按模式隔离知识空间**：RAG 支持模式级索引与检索，避免不同场景知识互相污染。  

---

## 面向的场景

### 适用场景

- **研发与文档协作**：代码/文档问答、方案拆解、工具执行辅助。  
- **知识密集型工作**：本地资料检索 + 对话推理（RAG）闭环。  
- **多步骤任务执行**：需要计划、执行、反思的复杂任务。  
- **结构化头脑风暴**：多角色观点碰撞、总结收敛、Markdown 导出。  
- **多会话并行工作**：运行中进程可见，支持任务后台推进。  

### 暂不建议场景

- 对硬实时、强 SLA 调度要求极高的场景。  
- 只追求极简单轮问答且对毫秒级延迟极度敏感的场景。  

---

## 架构设计的创新处

### 1) 策略可插拔的 Agent 编排层

- 通过统一引擎注册多执行策略，路由与执行解耦，便于后续扩展新策略。  
- 兼容自动路由与手动策略覆盖，兼顾“智能默认”与“可控操作”。

### 2) 分层记忆 + RAG 的双知识面

- 分层记忆承接会话演进与经验复用，RAG 提供外部知识召回。  
- 两者通过工具层整合到同一推理流程，而非独立子系统拼接。

### 3) 前后端职责边界明确

- 前端聚焦体验与状态编排。  
- Java 网关聚焦统一入口、鉴权、会话与运维边界。  
- Python 服务聚焦 Agent 推理与能力编排。  

### 4) 可演进的工程分层

- 从可运行到可扩展分阶段推进，兼容快速迭代与后续企业化增强。  
- 保持接口层稳定，允许底层模型、工具与检索实现逐步替换。

---

## 新颖功能一览

- **Ambient Mode 工作模式切换**：模式、主题与行为配置联动。  
- **主对话 + Agent 侧栏**：对话与执行细节并排查看。  
- **策略选择器**：自动 / Direct / ReAct / Plan-Execute 快速切换。  
- **Brainstorm 圆桌页**：多 Agent 协同讨论，支持记录沉淀与导出。  
- **会话持久化与后台执行可见**：跨会话跟踪运行状态与历史。  
- **桌面壳集成能力（Electron）**：托盘、全局快捷键、剪贴板等系统级交互。  

---

## 仓库结构

```text
ShadowLink/
├── shadowlink-web/        # React + Vite 前端
├── shadowlink-server/     # Spring Boot 多模块网关与会话服务
├── shadowlink-ai/         # FastAPI 智能体服务（Agent/RAG/Memory/Tools）
├── shadowlink-electron/   # Electron 桌面壳
├── docs/                  # 架构与设计文档
├── start.bat              # Windows 轻量启动（Python + Web）
├── start_l1_demo.bat      # Windows 全链路启动（Python + Java + Web）
├── start_l1_demo_mac.sh   # macOS 全链路启动
└── stop_l1_demo_mac.sh    # macOS 全链路停止
```

---

## 快速开始

### 环境要求

- Python `3.11`（最低建议 `3.10+`）
- Node.js `18+`
- JDK `21`（Java 网关）

### 一键启动（推荐）

### Windows

- 轻量体验（仅 Python + Web）：  
  `start.bat`
- 全链路体验（Python + Java + Web）：  
  `start_l1_demo.bat`

### macOS

- 全链路启动：  
  `bash start_l1_demo_mac.sh`
- 全链路停止：  
  `bash stop_l1_demo_mac.sh`

启动后默认访问：`http://localhost:3000`

### 典型端口

- Web Frontend: `3000`
- Java Gateway: `8080`
- Python AI Service: `8000`

---

## 文档索引

- 架构总计划：`docs/ARCHITECTURE_PLAN.md`
- 分层架构设计：`docs/LAYERED_ARCHITECTURE_DESIGN.md`
- 多智能体 Brainstorm 设计：`docs/MULTIAGENT_BRAINSTORM_DESIGN.md`
- macOS 启动指南：`docs/MAC_STARTUP_GUIDE.md`

> 注：部分能力仍处于持续演进阶段，README 以“当前仓库可验证实现 + 明确标注的设计方向”为准。

---

## 技术栈

- **Frontend**: React, TypeScript, Vite, Zustand, TanStack Query  
- **Gateway/Backend**: Java, Spring Boot, Spring Security, MyBatis-Plus  
- **AI Service**: FastAPI, LangGraph/LangChain, FAISS, MCP, 多模型 Provider  
- **Desktop**: Electron, PyQt（历史/兼容链路）

