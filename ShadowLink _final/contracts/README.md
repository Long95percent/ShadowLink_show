# 接口契约目录（contracts）

这里放 **「大家都要对齐」** 的说明，不是可运行的程序代码。改接口时，先改这里的文档，再改实现。

| 文件 / 目录 | 内容 |
|-------------|------|
| `openapi/shadowlink-ai-v1.yaml` | Python AI 服务（FastAPI）主要 HTTP 路径与请求/响应形状（与 `Result<T>` 包装一致） |
| `streaming-agent-sse.md` | Agent 流式 SSE：事件名、`data` 里 JSON 长什么样 |
| `gateway-frontend.md` | 前端开发时经 Vite 代理访问的路径说明（网关 vs 直连 Python） |
| `env.md` | 本地开发常用端口与环境变量（不写密钥） |
| `feature-design-workflow.md` | 加新功能时，前端+后端怎么一起想、谁先改契约 |

**和代码不一致时**：以 **正在运行的服务** 为准，然后 **尽快把契约改到一致**（提一个小 PR 只改文档即可）。
