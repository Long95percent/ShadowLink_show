"""Agent API endpoints — chat, stream, and execution management."""

from __future__ import annotations

import json
import time
from typing import Any

from fastapi import APIRouter, Depends
from sse_starlette.sse import EventSourceResponse

from app.agent.engine import AgentEngine
from app.core.dependencies import get_agent_engine
from app.models.agent import AgentRequest, AgentResponse
from app.models.common import Result

router = APIRouter()
_RUNNING_EXECUTIONS: dict[str, dict[str, Any]] = {}


@router.post("/chat")
async def agent_chat(
    request: AgentRequest,
    engine: Any = Depends(get_agent_engine),
) -> Result[AgentResponse]:
    """Execute an agent task (non-streaming).

    Automatically routes to the optimal strategy based on task complexity:
    - Simple -> Direct LLM
    - Moderate -> ReAct loop
    - Complex -> Plan-and-Execute
    - Multi-domain -> Supervisor MultiAgent
    """
    agent = engine or AgentEngine()
    response = await agent.execute(request)
    return Result.ok(data=response)


@router.post("/chat/stream")
@router.post("/stream")
async def agent_chat_stream(
    request: AgentRequest,
    engine: Any = Depends(get_agent_engine),
) -> EventSourceResponse:
    """Stream agent execution events via SSE.

    Event types: thought, action, observation, tool_call, tool_result, token, done, error
    Both /chat/stream (Java proxy) and /stream (direct Vite proxy) are supported.
    """

    async def event_generator():
        agent = engine or AgentEngine()
        _RUNNING_EXECUTIONS[request.session_id] = {
            "session_id": request.session_id,
            "mode_id": request.mode_id,
            "mode_name": (request.context or {}).get("mode_name", request.mode_id),
            "strategy": "",
            "status": "running",
            "started_at": int(time.time() * 1000),
            "updated_at": int(time.time() * 1000),
        }
        
        # Immediate heartbeat to verify connection (wrapped in StreamEvent model)
        yield {
            "event": "heartbeat",
            "data": json.dumps({
                "event": "heartbeat",
                "data": {"timestamp": int(time.time() * 1000)},
                "session_id": request.session_id,
                "timestamp": int(time.time() * 1000)
            }, ensure_ascii=False),
        }
        
        try:
            async for event in agent.execute_stream(request):
                if event.event.value == "done":
                    strategy = str(event.data.get("strategy", "")) if isinstance(event.data, dict) else ""
                    existing = _RUNNING_EXECUTIONS.get(request.session_id, {})
                    _RUNNING_EXECUTIONS[request.session_id] = {
                        **existing,
                        "strategy": strategy or existing.get("strategy", ""),
                        "status": "completed",
                        "updated_at": int(time.time() * 1000),
                    }
                elif event.event.value == "error":
                    existing = _RUNNING_EXECUTIONS.get(request.session_id, {})
                    _RUNNING_EXECUTIONS[request.session_id] = {
                        **existing,
                        "status": "failed",
                        "updated_at": int(time.time() * 1000),
                    }
                elif event.event.value == "thought":
                    content = str(event.data.get("content", "")) if isinstance(event.data, dict) else ""
                    if "Routed to " in content and " strategy" in content:
                        extracted = content.replace("Routed to ", "").replace(" strategy", "").strip()
                        existing = _RUNNING_EXECUTIONS.get(request.session_id, {})
                        _RUNNING_EXECUTIONS[request.session_id] = {
                            **existing,
                            "strategy": extracted or existing.get("strategy", ""),
                            "updated_at": int(time.time() * 1000),
                        }

                yield {
                    "event": event.event.value,
                    "data": json.dumps(event.model_dump(), ensure_ascii=False),
                }
        finally:
            # Keep only running executions in the in-memory registry for polling.
            state = _RUNNING_EXECUTIONS.get(request.session_id)
            if state and state.get("status") != "running":
                _RUNNING_EXECUTIONS.pop(request.session_id, None)

    return EventSourceResponse(event_generator())


@router.get("/processes/running")
async def list_running_processes(mode_id: str | None = None) -> Result[list[dict[str, Any]]]:
    """List running execution processes, optionally filtered by mode."""
    items = [
        process
        for process in _RUNNING_EXECUTIONS.values()
        if process.get("status") == "running" and (mode_id is None or process.get("mode_id") == mode_id)
    ]
    items.sort(key=lambda item: item.get("updated_at", 0), reverse=True)
    return Result.ok(data=items)
