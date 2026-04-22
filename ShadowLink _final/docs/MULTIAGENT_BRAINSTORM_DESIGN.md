# ShadowLink Multi-Agent Brainstorming System

> **Version**: 1.0  
> **Date**: 2026-04-17  
> **Status**: Design  
> **Scope**: Multi-Agent 头脑风暴模式的完整设计方案，含可视化交互方案

---

## 一、项目定位与竞赛亮点

### 1.1 我们在做什么

ShadowLink 的 Multi-Agent Brainstorming 不是简单的"多个 LLM 轮流说话"。

它是一个**结构化创意引擎**：多个具有独立人格和思维风格的 AI Agent，在经典创意方法论的框架下进行实时辩论、碰撞、融合，最终收敛出高质量创意方案。

用户全程可视化观看"思想的碰撞过程"，并随时介入引导方向。

### 1.2 核心竞赛亮点

| 亮点 | 说明 |
|------|------|
| **方法论驱动** | 不是自由聊天，而是基于六顶思考帽、魔鬼代言人、SCAMPER 等经典创意方法论的结构化流程 |
| **思想图谱可视化** | 实时展示多 Agent 思维碰撞的力导向图（Force-Directed Graph），每个想法是节点，关联是边 |
| **圆桌会议 UI** | 多 Agent 围坐圆桌的可视化布局，实时显示每个 Agent 的发言、思考状态、情绪倾向 |
| **创意 DNA 追溯** | 每个最终方案都可以追溯其"基因"——由哪个 Agent 提出、被谁挑战、被谁完善、经历了几轮进化 |
| **Human-in-the-Loop** | 用户不是旁观者，可以随时投票、引导方向、注入新约束、终止或加速某条思路 |
| **收敛算法** | 不是无限发散，而是有明确的发散-评估-收敛-精炼四阶段，自动产出结构化结论 |

### 1.3 与现有项目的关系

```
现有 Agent 架构:
  direct / react / plan_execute  ← 单 Agent 已稳定

本次新增:
  brainstorm (Multi-Agent)       ← 新的执行策略
    ├── 复用 AgentEngine 入口
    ├── 复用 StreamEvent 协议（扩展新事件类型）
    ├── 复用 Memory 系统
    ├── 复用 Tool 系统
    └── 新增前端可视化组件
```

---

## 二、系统架构总览

### 2.1 整体流程

```
用户发起头脑风暴话题
    ↓
BrainstormOrchestrator（调度器）
    ↓
┌─────────────────────────────────────────────────┐
│              Protocol Engine                      │
│   (选择头脑风暴方法论: 六顶帽 / 辩论 / SCAMPER)  │
└──────────────────────┬──────────────────────────┘
                       ↓
┌─────────────────────────────────────────────────┐
│             Agent Ensemble（智能体集群）           │
│                                                   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐         │
│  │ Explorer │ │ Critic   │ │ Expert   │         │
│  │ 探索者    │ │ 批判者    │ │ 领域专家  │         │
│  └──────────┘ └──────────┘ └──────────┘         │
│  ┌──────────┐ ┌──────────┐                       │
│  │ Advocate │ │Synthesizer│                      │
│  │ 魔鬼代言人│ │ 综合者    │                       │
│  └──────────┘ └──────────┘                       │
│                                                   │
│         ┌──────────────┐                          │
│         │  Moderator   │  ← 主持人节点            │
│         │  仲裁 & 推进  │                          │
│         └──────────────┘                          │
└──────────────────────┬──────────────────────────┘
                       ↓
┌─────────────────────────────────────────────────┐
│          Convergence Engine（收敛引擎）            │
│   投票聚合 / 语义聚类 / 质量评分 / 方案精炼       │
└──────────────────────┬──────────────────────────┘
                       ↓
结构化输出 + 创意 DNA 追溯报告
```

### 2.2 LangGraph 状态图设计

```
START
  → moderator_init          // 主持人分析话题，确定协议，分配角色
  → diverge_round           // 发散阶段：所有 Agent 并行生成想法
  → cross_evaluate          // 交叉评估：Agent 互相评论对方想法
  → human_checkpoint        // 用户介入点：投票/引导/注入约束
  → converge_round          // 收敛阶段：综合者整合最优想法
  → refine_round            // 精炼阶段：批判者挑战，探索者补充
  → should_continue         // 判断是否需要更多轮次
    ├── yes → diverge_round // 继续
    └── no  → final_report  // 生成最终报告
  → END
```

---

## 三、Agent 角色设计

### 3.1 角色矩阵

每个 Agent 不是简单的 prompt 区分，而是具有独立的**思维倾向、评分权重和交互策略**。

| 角色 | 代号 | 思维倾向 | 核心职责 | 可视化颜色 |
|------|------|----------|---------|-----------|
| 创意探索者 | `explorer` | 发散型 | 产生新奇的、非常规的想法，打破思维定势 | `#10B981` (绿) |
| 批判分析师 | `critic` | 收敛型 | 评估可行性，发现逻辑漏洞，提出风险 | `#EF4444` (红) |
| 领域专家 | `expert` | 知识型 | 基于专业知识给出依据，引用事实和案例 | `#3B82F6` (蓝) |
| 魔鬼代言人 | `advocate` | 对抗型 | 故意站在反面立场挑战共识，防止群体思维 | `#F59E0B` (黄) |
| 综合者 | `synthesizer` | 整合型 | 找到不同想法的交叉点，提炼核心洞察 | `#8B5CF6` (紫) |
| 主持人 | `moderator` | 引导型 | 控制节奏，决定发言顺序，判断收敛时机 | `#6B7280` (灰) |

### 3.2 角色 Prompt 架构

每个角色的 system prompt 包含四层：

```python
ROLE_PROMPT = {
    "identity": "你是{name}，一个{trait}的思考者...",
    "methodology": "你遵循{protocol}方法论中的{hat/role}...",
    "interaction_rules": "当其他Agent提出观点时，你应该...",
    "output_format": "你的每次发言必须包含：立场标签 + 核心观点 + 支撑论据 + 对他人观点的回应"
}
```

### 3.3 动态角色组合

不同的话题和方法论会激活不同的 Agent 子集：

```python
PROTOCOL_ROLES = {
    "six_hats": ["explorer", "critic", "expert", "advocate", "synthesizer", "moderator"],
    "debate": ["advocate_pro", "advocate_con", "expert", "moderator"],
    "scamper": ["explorer", "expert", "synthesizer", "moderator"],
    "rapid_ideation": ["explorer_1", "explorer_2", "explorer_3", "synthesizer", "moderator"],
}
```

---

## 四、头脑风暴协议（Protocol）

### 4.1 六顶思考帽协议

Edward de Bono 的六顶思考帽，映射到 Agent 角色：

```
白帽（事实）    → Expert         收集已知事实和数据
红帽（直觉）    → Explorer       凭直觉和情感反应
黑帽（批判）    → Critic         风险评估和问题发现
黄帽（乐观）    → Synthesizer    发现价值和可能性
绿帽（创造）    → Explorer(+)    创意和替代方案
蓝帽（过程）    → Moderator      控制思考过程
```

**执行流程：**

```
Round 1: 白帽发言 → Expert 陈述事实
Round 2: 绿帽发言 → Explorer 发散创意
Round 3: 黄帽发言 → Synthesizer 提炼价值
Round 4: 黑帽发言 → Critic 提出风险
Round 5: 红帽发言 → 所有 Agent 表达直觉偏好
Round 6: 蓝帽总结 → Moderator 收敛结论
```

### 4.2 结构化辩论协议

```
Phase 1: 立论（Opening）
  - 正方 Agent 提出核心论点
  - 反方 Agent 提出对立论点

Phase 2: 质询（Cross-Examination）
  - 交叉提问，挑战对方论据
  - Expert 提供事实支撑

Phase 3: 自由辩论（Free Debate）
  - 所有 Agent 参与，不限立场
  - Moderator 控制节奏

Phase 4: 总结陈词（Closing）
  - 各方总结核心观点
  - Synthesizer 提炼双方最优论点
```

### 4.3 SCAMPER 协议

分七轮，每轮聚焦一个维度：

```
S - Substitute（替代）: 什么可以被替换？
C - Combine（组合）: 哪些元素可以合并？
A - Adapt（适应）: 能从其他领域借鉴什么？
M - Modify（修改）: 放大或缩小什么？
P - Put to other use（另做他用）: 换个场景能怎么用？
E - Eliminate（消除）: 去掉什么能更好？
R - Reverse（反转）: 反过来会怎样？
```

### 4.4 快速创意风暴协议

高密度发散模式，适合需要大量创意的场景：

```
Round 1: 每个 Agent 独立生成 3-5 个想法（并行，无交互）
Round 2: 想法池打乱，每个 Agent 在他人想法上 "+1"（叠加改进）
Round 3: 投票，选出 Top-N 想法
Round 4: Top-N 想法深度展开
```

---

## 五、后端实现方案

### 5.1 新增状态定义

文件：`shadowlink-ai/app/agent/state.py`

```python
class BrainstormState(TypedDict):
    """Multi-Agent Brainstorming state."""

    messages: Annotated[Sequence[BaseMessage], add_messages]
    topic: str                          # 头脑风暴主题
    protocol: str                       # 使用的方法论协议
    phase: str                          # 当前阶段 (diverge/evaluate/converge/refine)
    round_count: int                    # 当前轮次
    max_rounds: int                     # 最大轮次

    # Agent 管理
    active_agents: list[dict]           # 激活的 Agent 列表（角色+配置）
    current_speaker: str | None         # 当前发言 Agent

    # 想法管理
    idea_pool: list[dict]               # 所有产生的想法
    idea_graph: dict[str, list[str]]    # 想法之间的关联图（id -> [related_ids]）
    idea_scores: dict[str, float]       # 每个想法的综合评分

    # 人类介入
    human_feedback: list[dict]          # 用户的投票/引导/约束
    pending_human_input: bool           # 是否在等待用户输入

    # 收敛状态
    consensus_score: float              # 共识度 (0-1)
    final_synthesis: str | None         # 最终综合结论
```

### 5.2 想法（Idea）数据模型

```python
class Idea(BaseModel):
    """头脑风暴中产生的单个想法。"""

    id: str                             # 唯一标识 idea-xxxx
    content: str                        # 想法内容
    author: str                         # 产生该想法的 Agent 角色
    round: int                          # 产生于第几轮
    phase: str                          # 产生于哪个阶段

    parent_ids: list[str] = []          # 由哪些想法演化/组合而来（创意 DNA）
    tags: list[str] = []                # 标签（可行性/创新性/风险等）
    stance: str = "neutral"             # 立场倾向（positive/negative/neutral）

    scores: dict[str, float] = {}       # 各 Agent 对该想法的评分
    final_score: float = 0.0            # 加权综合分
    status: str = "active"              # active / merged / eliminated / selected

    reactions: list[dict] = []          # 其他 Agent 的反应记录
    human_vote: int | None = None       # 用户投票 (+1 / -1 / None)
```

### 5.3 LangGraph 图构建

文件：`shadowlink-ai/app/agent/brainstorm/graph.py`

```python
class BrainstormGraph:
    """Multi-Agent Brainstorming LangGraph implementation."""

    def __init__(self, llm, tools, protocol="six_hats"):
        self.llm = llm
        self.tools = tools
        self.protocol = protocol
        self.agents = self._create_agents(protocol)

    def build(self):
        graph = StateGraph(BrainstormState)

        # 核心节点
        graph.add_node("moderator_init", self._moderator_init)
        graph.add_node("diverge", self._diverge_round)
        graph.add_node("cross_evaluate", self._cross_evaluate)
        graph.add_node("human_checkpoint", self._human_checkpoint)
        graph.add_node("converge", self._converge_round)
        graph.add_node("refine", self._refine_round)
        graph.add_node("final_report", self._final_report)

        # 流转边
        graph.add_edge(START, "moderator_init")
        graph.add_edge("moderator_init", "diverge")
        graph.add_edge("diverge", "cross_evaluate")
        graph.add_edge("cross_evaluate", "human_checkpoint")
        graph.add_conditional_edges(
            "human_checkpoint",
            self._route_after_human,
            {"converge": "converge", "diverge": "diverge"}
        )
        graph.add_edge("converge", "refine")
        graph.add_conditional_edges(
            "refine",
            self._should_continue,
            {"continue": "diverge", "finish": "final_report"}
        )
        graph.add_edge("final_report", END)

        return graph.compile(
            interrupt_before=["human_checkpoint"]  # 用户介入断点
        )
```

### 5.4 核心节点实现

#### 发散节点（Diverge）

```python
async def _diverge_round(self, state: BrainstormState) -> dict:
    """所有 Agent 并行生成想法。"""
    new_ideas = []

    # 并行调用所有非 moderator Agent
    tasks = []
    for agent in state["active_agents"]:
        if agent["role"] != "moderator":
            tasks.append(self._agent_generate_ideas(
                agent=agent,
                topic=state["topic"],
                existing_ideas=state["idea_pool"],
                protocol_context=self._get_protocol_context(state),
            ))

    results = await asyncio.gather(*tasks)

    for agent, ideas in zip(state["active_agents"], results):
        for idea in ideas:
            idea["author"] = agent["role"]
            idea["round"] = state["round_count"]
            new_ideas.append(idea)

    return {
        "idea_pool": state["idea_pool"] + new_ideas,
        "phase": "diverge",
        "round_count": state["round_count"] + 1,
    }
```

#### 交叉评估节点（Cross-Evaluate）

```python
async def _cross_evaluate(self, state: BrainstormState) -> dict:
    """Agent 互相评估彼此的想法。"""
    updated_ideas = list(state["idea_pool"])
    new_edges = dict(state["idea_graph"])

    for agent in state["active_agents"]:
        # 每个 Agent 评估非自己提出的想法
        others_ideas = [i for i in updated_ideas if i["author"] != agent["role"]]

        evaluations = await self._agent_evaluate(
            agent=agent,
            ideas=others_ideas,
            role_bias=agent.get("evaluation_bias", {}),
        )

        for eval_result in evaluations:
            idea_id = eval_result["idea_id"]
            # 更新评分
            for idea in updated_ideas:
                if idea["id"] == idea_id:
                    idea["scores"][agent["role"]] = eval_result["score"]
                    idea["reactions"].append({
                        "agent": agent["role"],
                        "reaction": eval_result["reaction"],
                        "score": eval_result["score"],
                    })

            # 如果评估中产生了新的关联想法
            if eval_result.get("spawn_idea"):
                new_idea = eval_result["spawn_idea"]
                new_idea["parent_ids"] = [idea_id]
                updated_ideas.append(new_idea)
                new_edges.setdefault(idea_id, []).append(new_idea["id"])

    return {
        "idea_pool": updated_ideas,
        "idea_graph": new_edges,
        "phase": "evaluate",
    }
```

#### 收敛节点（Converge）

```python
async def _converge_round(self, state: BrainstormState) -> dict:
    """Synthesizer 整合最优想法，计算共识度。"""
    # 1. 计算每个想法的综合评分
    scored_ideas = self._compute_weighted_scores(state["idea_pool"], state["active_agents"])

    # 2. 语义聚类（基于 embedding 相似度）
    clusters = await self._semantic_cluster(scored_ideas)

    # 3. Synthesizer Agent 生成综合洞察
    synthesis = await self._agent_synthesize(
        ideas=scored_ideas,
        clusters=clusters,
        human_feedback=state["human_feedback"],
    )

    # 4. 计算共识度
    consensus = self._compute_consensus(scored_ideas)

    return {
        "idea_pool": scored_ideas,
        "consensus_score": consensus,
        "phase": "converge",
    }
```

### 5.5 新增 SSE 事件类型

为头脑风暴扩展 `StreamEventType`：

```python
# 新增事件类型
AGENT_JOIN = "agent_join"              # Agent 加入圆桌
AGENT_SPEAK = "agent_speak"            # Agent 发言（含角色、内容、情绪）
IDEA_CREATED = "idea_created"          # 新想法产生
IDEA_EVOLVED = "idea_evolved"          # 想法被改进/演化
IDEA_CHALLENGED = "idea_challenged"    # 想法被挑战
IDEA_MERGED = "idea_merged"            # 多个想法合并
IDEA_SCORED = "idea_scored"            # 想法被评分
PHASE_CHANGE = "phase_change"          # 阶段切换
VOTE_REQUEST = "vote_request"          # 请求用户投票
CONSENSUS_UPDATE = "consensus_update"  # 共识度更新
BRAINSTORM_DONE = "brainstorm_done"    # 头脑风暴结束
```

### 5.6 事件数据结构示例

```json
// Agent 发言事件
{
  "event": "agent_speak",
  "data": {
    "agent_id": "explorer",
    "agent_name": "创意探索者",
    "agent_color": "#10B981",
    "content": "如果我们把这个问题反过来想...",
    "stance": "positive",
    "emotion": "excited",
    "references": ["idea-001", "idea-003"],
    "round": 2
  }
}

// 想法创建事件
{
  "event": "idea_created",
  "data": {
    "idea": {
      "id": "idea-007",
      "content": "利用区块链实现去中心化身份验证",
      "author": "explorer",
      "parent_ids": ["idea-003"],
      "tags": ["innovative", "technical"],
      "round": 2
    }
  }
}

// 共识度更新
{
  "event": "consensus_update",
  "data": {
    "score": 0.72,
    "top_ideas": ["idea-003", "idea-007", "idea-012"],
    "phase": "converge",
    "round": 3
  }
}
```

### 5.7 与 AgentEngine 的集成

在现有 `AgentEngine` 中注册 brainstorm 策略：

```python
# engine.py 中新增策略映射
COMPLEXITY_STRATEGY_MAP = {
    ...
    TaskComplexity.MULTI_DOMAIN: AgentStrategy.BRAINSTORM,  # 或保留 SUPERVISOR
}

# lifespan.py 中注册
from app.agent.brainstorm.executor import BrainstormExecutor
engine.register_strategy(AgentStrategy.BRAINSTORM, BrainstormExecutor(llm_client=llm, tools=tools))
```

也可以让用户在前端显式选择"头脑风暴"模式触发，而非仅依赖自动路由。

### 5.8 目录结构

```
shadowlink-ai/app/agent/brainstorm/
├── __init__.py
├── graph.py              # LangGraph 状态图定义
├── executor.py           # BrainstormExecutor（统一入口）
├── state.py              # BrainstormState + Idea 数据模型
├── protocols/
│   ├── __init__.py
│   ├── base.py           # Protocol 基类
│   ├── six_hats.py       # 六顶思考帽协议
│   ├── debate.py         # 结构化辩论协议
│   ├── scamper.py        # SCAMPER 协议
│   └── rapid.py          # 快速创意风暴
├── agents/
│   ├── __init__.py
│   ├── base.py           # BrainstormAgent 基类
│   ├── explorer.py       # 创意探索者
│   ├── critic.py         # 批判分析师
│   ├── expert.py         # 领域专家
│   ├── advocate.py       # 魔鬼代言人
│   ├── synthesizer.py    # 综合者
│   └── moderator.py      # 主持人
├── convergence.py        # 收敛算法（评分、聚类、共识检测）
└── idea_tracker.py       # 创意 DNA 追溯引擎
```

---

## 六、前端可视化设计

### 6.1 可视化架构总览

前端可视化是本项目最大的差异化亮点。采用三层可视化：

```
Layer 1: 圆桌视图（Round Table View）
  → 展示 Agent 围坐圆桌实时讨论的场景

Layer 2: 思想图谱（Idea Graph View）
  → 力导向图展示所有想法的关联、演化、聚类

Layer 3: 时间线视图（Timeline View）
  → 展示头脑风暴的阶段进程和创意 DNA 演化
```

用户可以在三个视图之间自由切换，也可以分屏同时展示。

### 6.2 圆桌视图（Round Table View）

**核心交互：**

```
            ┌─────────────┐
            │   Explorer   │
            │   🟢 发言中   │
            └──────┬──────┘
                   │
    ┌──────────┐   │   ┌──────────┐
    │  Critic  │───┼───│  Expert  │
    │  🔴 思考中│   │   │  🔵 等待  │
    └──────────┘   │   └──────────┘
                   │
    ┌──────────┐   │   ┌──────────┐
    │ Advocate │───┼───│Synthesizer│
    │  🟡 等待  │   │   │  🟣 等待  │
    └──────────┘   │   └──────────┘
                   │
            ┌──────┴──────┐
            │  Moderator  │
            │  ⚫ 监控中   │
            └─────────────┘

          中央区域：当前议题 + 进度指示器

          底部：用户输入栏 + 投票面板
```

**设计要素：**

- Agent 头像环绕圆桌排列，使用 CSS `transform: rotate()` + `translate()` 实现
- 当前发言者有光晕动画和放大效果
- 发言内容以气泡形式从 Agent 头像旁弹出，带打字机效果
- Agent 之间有动态连线，表示"回应"关系（A 回应了 B 的观点）
- 中心区域显示当前阶段、轮次、共识度仪表盘
- 每个 Agent 的角色颜色贯穿整个 UI

**前端组件结构：**

```
BrainstormPage/
├── RoundTableView/
│   ├── AgentAvatar.tsx         # 单个 Agent 头像 + 状态指示
│   ├── AgentSpeechBubble.tsx   # 发言气泡（流式文本 + 打字机效果）
│   ├── RoundTable.tsx          # 圆桌布局容器
│   ├── ConnectionLines.tsx     # Agent 间的动态连线（SVG/Canvas）
│   ├── CenterPanel.tsx         # 中心信息面板（议题/阶段/共识度）
│   └── PhaseIndicator.tsx      # 阶段进度条
```

### 6.3 思想图谱（Idea Graph View）

**核心技术：ReactFlow + 自定义节点**

```
┌────────────────────────────────────────────────────┐
│                   Idea Graph                        │
│                                                     │
│     [idea-001]──────[idea-003]──────[idea-007]     │
│     Explorer        Expert          Explorer        │
│     "初始想法A"      "基于A的改进"     "突破性变体"   │
│     ⭐ 3.2          ⭐ 4.1           ⭐ 4.8         │
│         │               │                           │
│         └───[idea-005]──┘                           │
│             Synthesizer                              │
│             "A+B的融合"                               │
│             ⭐ 4.5                                    │
│                                                     │
│     [idea-002]──────[idea-006]                      │
│     Advocate         Critic                          │
│     "反向思路B"      "B的可行性分析"                   │
│     ⭐ 2.8          ⭐ 3.5                           │
│                                                     │
│  ┌─────────────────────────────────────┐            │
│  │ 图例: 节点大小=评分 颜色=作者角色     │            │
│  │ 边: 实线=演化 虚线=关联 粗细=关联强度 │            │
│  └─────────────────────────────────────┘            │
└────────────────────────────────────────────────────┘
```

**设计要素：**

- 使用 ReactFlow 的力导向布局（dagre + d3-force）
- 节点样式：圆角卡片，边框颜色 = 作者角色色，大小 = 综合评分
- 节点内容：想法摘要 + 作者头像 + 评分星标
- 边的语义：实线 = 直接演化（parent-child），虚线 = 语义关联
- 新节点出现时有弹入动画（Framer Motion）
- 点击节点展开详情面板：完整内容 + 创意 DNA + 各 Agent 评价
- 聚类高亮：语义相近的想法用半透明背景色分组
- 支持缩放、拖拽、自动布局切换（力导向/树形/环形）

**前端组件结构：**

```
IdeaGraphView/
├── IdeaNode.tsx            # 自定义 ReactFlow 节点
├── IdeaEdge.tsx            # 自定义边（演化/关联）
├── IdeaGraph.tsx           # 图容器 + 布局引擎
├── IdeaDetailPanel.tsx     # 点击节点后的详情侧边栏
├── ClusterOverlay.tsx      # 语义聚类的背景分组
├── GraphControls.tsx       # 缩放/布局切换/筛选工具栏
└── GraphLegend.tsx         # 图例说明
```

### 6.4 时间线视图（Timeline View）

```
Phase 1: 发散          Phase 2: 评估          Phase 3: 收敛
─────────────────────────────────────────────────────────────
Round 1                 Round 2                Round 3
┌──┐ ┌──┐ ┌──┐        ┌──┐ ┌──┐             ┌──┐
│E │ │C │ │X │        │E↔C│ │X↔A│           │S │ 综合
│  │ │  │ │  │        │  │ │  │             │  │
│3 │ │2 │ │2 │ideas   │评│ │评│             │Top│
│  │ │  │ │  │        │分│ │分│             │ 3 │
└──┘ └──┘ └──┘        └──┘ └──┘             └──┘
                                              │
                       👤 用户投票              ↓
                       +1 idea-003           最终方案
                       -1 idea-002
```

**设计要素：**

- 水平时间线，从左到右展示轮次进行
- 每个阶段用不同背景色区分
- 竖直方向堆叠该轮产生的想法卡片
- 想法之间的演化关系用贝塞尔曲线连接
- 用户介入点用特殊图标标注
- 鼠标悬停可查看该时间点的快照

### 6.5 用户交互面板

头脑风暴过程中，用户可以：

```
┌─────────────────────────────────────────────┐
│  🎯 头脑风暴控制面板                         │
│                                              │
│  [发起新约束]  [引导方向]  [暂停/继续]        │
│                                              │
│  当前想法投票:                                │
│  ┌───────────────────────────────────┐       │
│  │ 💡 idea-003: "利用语义搜索..."     │       │
│  │ [👍 +1] [👎 -1] [💬 评论] [🔥 加速] │      │
│  └───────────────────────────────────┘       │
│  ┌───────────────────────────────────┐       │
│  │ 💡 idea-007: "结合知识图谱..."     │       │
│  │ [👍 +1] [👎 -1] [💬 评论] [🔥 加速] │      │
│  └───────────────────────────────────┘       │
│                                              │
│  输入你的想法或约束:                          │
│  ┌───────────────────────────────┐ [发送]    │
│  │ _                             │           │
│  └───────────────────────────────┘           │
│                                              │
│  协议: 六顶思考帽  轮次: 2/5  共识度: 0.45   │
└─────────────────────────────────────────────┘
```

**交互能力：**

| 操作 | 效果 |
|------|------|
| 👍 / 👎 投票 | 影响想法的加权评分，引导收敛方向 |
| 💬 评论 | 注入为 human_feedback，所有 Agent 在下一轮看到 |
| 🔥 加速 | 要求 Agent 围绕该想法深入展开 |
| 发起约束 | 添加新的限制条件（如"预算 < 10万"） |
| 引导方向 | 修改下一轮的焦点话题 |
| 暂停/继续 | 控制头脑风暴节奏 |

### 6.6 共识度可视化

圆桌中心的仪表盘实时展示：

```
         ┌───────────────┐
         │   共识度 72%    │
         │   ████████░░   │
         │               │
         │  发散 → 评估   │
         │  Round 3 / 5  │
         └───────────────┘
```

- 使用环形进度条（SVG），颜色从红（低共识）渐变到绿（高共识）
- 共识度 > 0.8 时自动建议进入收敛阶段
- 显示当前阶段和轮次

---

## 七、前端技术选型与实现

### 7.1 核心依赖

```json
{
  "reactflow": "^11.x",           // 思想图谱的图引擎
  "framer-motion": "已有",        // 动画系统
  "d3-force": "^3.x",            // 力导向布局算法
  "dagre": "^0.8.x",             // 有向图布局（可选）
  "zustand": "已有",              // 状态管理
  "tailwindcss": "已有"           // 样式
}
```

### 7.2 状态管理（Zustand Store）

```typescript
// stores/brainstorm-store.ts

interface BrainstormState {
  // 会话状态
  isActive: boolean
  topic: string
  protocol: 'six_hats' | 'debate' | 'scamper' | 'rapid'
  phase: 'init' | 'diverge' | 'evaluate' | 'converge' | 'refine' | 'done'
  round: number
  maxRounds: number
  consensusScore: number

  // Agent 状态
  agents: BrainstormAgent[]
  currentSpeaker: string | null
  speakerQueue: string[]

  // 想法管理
  ideas: Idea[]
  ideaGraph: { source: string; target: string; type: 'evolution' | 'association' }[]
  selectedIdeaId: string | null

  // 用户交互
  userVotes: Record<string, number>
  userComments: Record<string, string[]>

  // 视图控制
  activeView: 'roundtable' | 'graph' | 'timeline'

  // 动作
  startBrainstorm: (topic: string, protocol: string) => void
  handleStreamEvent: (event: StreamEvent) => void
  voteIdea: (ideaId: string, vote: number) => void
  addComment: (ideaId: string, comment: string) => void
  injectConstraint: (constraint: string) => void
  setActiveView: (view: string) => void
  pauseResume: () => void
}
```

### 7.3 SSE 事件处理

扩展现有 `sse.ts`，增加头脑风暴事件解析：

```typescript
// services/brainstorm-sse.ts

function handleBrainstormEvent(event: StreamEvent, store: BrainstormState) {
  switch (event.event) {
    case 'agent_join':
      store.addAgent(event.data as BrainstormAgent)
      break

    case 'agent_speak':
      store.setCurrentSpeaker(event.data.agent_id)
      store.appendSpeech(event.data.agent_id, event.data.content)
      break

    case 'idea_created':
      store.addIdea(event.data.idea)
      break

    case 'idea_evolved':
      store.evolveIdea(event.data.original_id, event.data.new_idea)
      store.addEdge(event.data.original_id, event.data.new_idea.id, 'evolution')
      break

    case 'idea_scored':
      store.updateIdeaScore(event.data.idea_id, event.data.scores)
      break

    case 'phase_change':
      store.setPhase(event.data.phase)
      store.setRound(event.data.round)
      break

    case 'consensus_update':
      store.setConsensusScore(event.data.score)
      break

    case 'vote_request':
      store.showVotePanel(event.data.ideas)
      break

    case 'brainstorm_done':
      store.finishBrainstorm(event.data.synthesis)
      break
  }
}
```

### 7.4 前端目录结构

```
shadowlink-web/src/
├── components/
│   └── brainstorm/
│       ├── BrainstormLauncher.tsx     # 发起头脑风暴的入口（选择话题+协议）
│       ├── BrainstormPanel.tsx        # 头脑风暴主容器（视图切换）
│       ├── roundtable/
│       │   ├── RoundTable.tsx         # 圆桌布局
│       │   ├── AgentSeat.tsx          # Agent 座位（头像+状态+气泡）
│       │   ├── SpeechBubble.tsx       # 发言气泡（流式文本）
│       │   ├── ConnectionArcs.tsx     # Agent 间连线
│       │   └── CenterDashboard.tsx    # 中心仪表盘
│       ├── graph/
│       │   ├── IdeaGraph.tsx          # ReactFlow 图容器
│       │   ├── IdeaNode.tsx           # 自定义想法节点
│       │   ├── IdeaEdge.tsx           # 自定义关联边
│       │   ├── ClusterGroup.tsx       # 聚类分组
│       │   └── IdeaDetail.tsx         # 想法详情面板
│       ├── timeline/
│       │   ├── Timeline.tsx           # 时间线视图
│       │   ├── RoundColumn.tsx        # 单轮卡片列
│       │   └── EvolutionPath.tsx      # 演化路径连线
│       ├── controls/
│       │   ├── VotePanel.tsx          # 投票面板
│       │   ├── ConstraintInput.tsx    # 约束输入
│       │   ├── ProtocolSelector.tsx   # 方法论选择器
│       │   └── BrainstormControls.tsx # 暂停/继续/结束
│       └── report/
│           ├── SynthesisReport.tsx    # 最终综合报告
│           └── IdeaDNA.tsx            # 创意 DNA 追溯图
├── stores/
│   └── brainstorm-store.ts
├── services/
│   └── brainstorm-sse.ts
├── types/
│   └── brainstorm.ts
└── pages/
    └── BrainstormPage.tsx
```

---

## 八、创意 DNA 追溯系统

### 8.1 核心概念

每个最终方案都有完整的"基因图谱"，追溯其诞生过程：

```
最终方案: "基于语义搜索的智能推荐系统"
├── 基因来源:
│   ├── idea-003 (Explorer, Round 1): "语义搜索比关键词搜索更精准"
│   ├── idea-007 (Expert, Round 2): "可以结合知识图谱增强语义理解"
│   └── idea-012 (Synthesizer, Round 3): "融合向量检索 + 图推理"
├── 关键挑战:
│   ├── idea-005 (Critic, Round 2): "冷启动问题怎么解决？"
│   └── idea-009 (Advocate, Round 2): "纯语义搜索的召回率可能不够"
├── 进化过程:
│   ├── Round 1: 初始想法 (idea-003)
│   ├── Round 2: Expert 补充技术路径 → 演化为 idea-007
│   ├── Round 2: Critic 指出冷启动问题 → 触发 idea-008 (补充方案)
│   ├── Round 3: Synthesizer 融合 → idea-012
│   └── Round 3: 用户 +1 确认方向
└── 最终评分: 4.8/5.0
```

### 8.2 可视化呈现

使用树形图 + 时间轴混合展示：

```
idea-003 ─── idea-007 ─── idea-012 ─── ✅ Final
  (R1)         (R2)         (R3)
               ↑
idea-005 ──── ┘ (挑战触发改进)
  (R2)
```

---

## 九、实施路线图

### Phase 1: 核心骨架（Week 1-2）

**目标：最小可运行的 Multi-Agent 头脑风暴**

后端：
- [ ] 定义 `BrainstormState` 和 `Idea` 数据模型
- [ ] 实现 `BrainstormGraph` 的基础 LangGraph 状态图
- [ ] 实现 `Moderator` 初始化节点（话题分析 + 角色分配）
- [ ] 实现 `diverge_round` 节点（Agent 并行生成想法）
- [ ] 实现 `BrainstormExecutor` 并注册到 `AgentEngine`
- [ ] 扩展 `StreamEventType` 支持头脑风暴事件
- [ ] 打通 SSE 流式输出

前端：
- [ ] 创建 `brainstorm-store.ts` 状态管理
- [ ] 创建 `BrainstormPage` 入口页面
- [ ] 实现 `BrainstormLauncher`（话题 + 协议选择）
- [ ] 实现基础圆桌视图（Agent 头像 + 简单气泡）
- [ ] 扩展 SSE 处理器解析头脑风暴事件

### Phase 2: 完整流程（Week 3-4）

**目标：完整的发散-评估-收敛-精炼循环**

后端：
- [ ] 实现所有 6 个 Agent 角色的 prompt 和行为
- [ ] 实现 `cross_evaluate` 交叉评估节点
- [ ] 实现 `converge_round` 收敛节点
- [ ] 实现 `refine_round` 精炼节点
- [ ] 实现 `human_checkpoint` 用户介入断点
- [ ] 实现六顶思考帽协议完整流程
- [ ] 实现想法评分和排序算法

前端：
- [ ] 完善圆桌视图动画（发言、连线、状态切换）
- [ ] 实现投票面板和约束输入
- [ ] 实现共识度仪表盘
- [ ] 实现阶段进度指示器

### Phase 3: 可视化增强（Week 5-6）

**目标：竞赛级的可视化效果**

前端：
- [ ] 接入 ReactFlow 实现思想图谱
- [ ] 实现自定义 IdeaNode 和 IdeaEdge
- [ ] 实现力导向布局和语义聚类可视化
- [ ] 实现时间线视图
- [ ] 实现创意 DNA 追溯图
- [ ] 实现视图切换动画（Framer Motion）
- [ ] 添加想法详情面板（侧边栏）
- [ ] 打磨交互细节（hover、选中、高亮）

### Phase 4: 协议扩展与打磨（Week 7-8）

**目标：多种方法论 + 演示级体验**

后端：
- [ ] 实现结构化辩论协议
- [ ] 实现 SCAMPER 协议
- [ ] 实现快速创意风暴协议
- [ ] 优化收敛算法（语义聚类 + 加权评分）
- [ ] 实现头脑风暴结果的结构化报告生成

前端：
- [ ] 优化圆桌视图动画流畅度
- [ ] 添加头脑风暴结果报告页面
- [ ] 添加历史头脑风暴回放功能
- [ ] 性能优化（大量节点时的图谱渲染）
- [ ] 响应式布局适配

---

## 十、技术风险与应对

| 风险 | 影响 | 应对策略 |
|------|------|---------|
| 多 Agent 并行 LLM 调用延迟高 | 用户等待时间长 | 流式事件 + 逐个 Agent 发言动画掩盖延迟 |
| Agent 输出结构不稳定 | 无法可靠解析想法 | 使用 structured output (JSON mode) + 后处理校验 |
| 想法图谱节点过多导致性能问题 | 前端卡顿 | 虚拟化渲染 + 聚类折叠 + 分页加载 |
| LLM Token 消耗过大 | 成本过高 | 限制轮次 + 使用更小模型做评估 + 摘要压缩 |
| 收敛困难（Agent 总是产生新想法） | 头脑风暴无法结束 | 强制轮次上限 + 共识度阈值自动终止 |
| Human-in-the-Loop 打断流程 | 状态管理复杂 | LangGraph interrupt_before + 状态恢复机制 |

---

## 十一、竞赛演示策略

### 11.1 推荐演示话题

选择能充分展示系统能力的话题：

1. **"如何用 AI 改善城市交通"** — 多角度、有争议、可操作
2. **"设计一个面向Z世代的新社交产品"** — 创意丰富、用户画像清晰
3. **"开源项目如何实现商业化"** — 有正反方、有案例可引

### 11.2 演示脚本

```
1. 用户输入话题 → 系统自动选择协议和分配角色（5s）
2. 圆桌视图：Agent 逐一加入圆桌，自我介绍（15s）
3. 发散阶段：Agent 并行发言，气泡逐一弹出（30s）
4. 切换到思想图谱：展示想法关联图动态生长（10s）
5. 用户投票：对某个想法 +1（5s）
6. 收敛阶段：Synthesizer 总结，共识度上升（20s）
7. 最终报告：展示创意 DNA 追溯（10s）

总时长: ~2 分钟
```

### 11.3 视觉印象设计

- 圆桌视图的暗色主题 + 角色霓虹光效 → 科技感
- 想法图谱的力导向动画 → 生命感
- 共识度环形进度条 → 目标感
- 创意 DNA 追溯图 → 深度感

---

## 十二、与现有系统的完整集成清单

| 模块 | 集成方式 | 改动范围 |
|------|---------|---------|
| `AgentEngine` | 新增 `BRAINSTORM` 策略注册 | `engine.py` 小改 |
| `AgentStrategy` enum | 新增 `BRAINSTORM` 值 | `models/agent.py` 小改 |
| `StreamEventType` enum | 新增 10+ 事件类型 | `models/common.py` 扩展 |
| `state.py` | 新增 `BrainstormState` | 新增定义 |
| `lifespan.py` | 注册 `BrainstormExecutor` | 小改 |
| `agent_router.py` | 新增头脑风暴专用端点（可选） | 可选扩展 |
| Java Gateway | SSE 透传不需要改动 | 无改动 |
| 前端 `types/agent.ts` | 扩展 `AgentStrategy` 和 `StreamEventType` | 扩展 |
| 前端 `services/sse.ts` | 扩展事件解析 | 扩展 |
| 前端路由 | 新增 `/brainstorm` 路由 | 小改 |
| 前端导航 | Sidebar 新增入口 | 小改 |

**关键原则：最大程度复用现有基础设施，新增代码集中在 `brainstorm/` 子目录。**

---

## 十三、成功标准

### 必须达成

- [ ] 用户输入话题后，3+ 个 Agent 能自动开始结构化讨论
- [ ] 至少支持一种完整的头脑风暴协议（六顶思考帽）
- [ ] 圆桌视图能实时展示 Agent 的发言和状态
- [ ] 思想图谱能展示想法的关联关系
- [ ] 用户能投票影响收敛方向
- [ ] 能产出包含创意 DNA 的结构化最终报告

### 加分项

- [ ] 支持 2+ 种头脑风暴协议
- [ ] 三种视图（圆桌/图谱/时间线）均可用
- [ ] 完整的 Human-in-the-Loop 交互
- [ ] 历史头脑风暴记录和回放
- [ ] 响应式设计，移动端可用

---

## 十四、总结

ShadowLink Multi-Agent Brainstorming 的核心竞争力不在于"有多少个 Agent"，而在于：

1. **方法论驱动** — 经典创意方法论 + AI 执行力 = 结构化创意引擎
2. **过程可视化** — 把"思想碰撞"变成可看、可交互的视觉体验
3. **人机协作** — 用户不是旁观者，而是创意过程的引导者
4. **可追溯性** — 每个结论都有清晰的演化路径，这是人类头脑风暴做不到的

这不只是一个技术 demo，而是对"AI 如何增强人类创造力"这个命题的一次系统性回答。
