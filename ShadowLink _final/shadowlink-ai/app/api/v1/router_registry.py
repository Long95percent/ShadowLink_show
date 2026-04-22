"""Central registration of v1 HTTP routers — keeps main.py free of path wiring."""

from __future__ import annotations

from fastapi import FastAPI

from app.api.v1.routers import (
    agent_router,
    file_router,
    health_router,
    mcp_router,
    rag_router,
    settings_router,
    system_router,
)


def mount_api_v1_routers(application: FastAPI) -> None:
    """Attach all v1 routers with the same prefixes as before this refactor."""
    application.include_router(health_router.router, tags=["health"])
    application.include_router(agent_router.router, prefix="/v1/agent", tags=["agent"])
    application.include_router(rag_router.router, prefix="/v1/rag", tags=["rag"])
    application.include_router(mcp_router.router, prefix="/v1/mcp", tags=["mcp"])
    application.include_router(file_router.router, prefix="/v1/file", tags=["file"])
    application.include_router(settings_router.router, prefix="/v1/settings", tags=["settings"])
    application.include_router(system_router.router, prefix="/v1/system", tags=["system"])
