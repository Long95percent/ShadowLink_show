"""ShadowLink AI Service — FastAPI application entry point."""

from __future__ import annotations

from fastapi import FastAPI

from app.config import settings
from app.core.exceptions import register_exception_handlers
from app.core.lifespan import lifespan
from app.core.logging import setup_logging
from app.core.middleware import register_middleware
from app.api.v1.router_registry import mount_api_v1_routers

# ── Bootstrap logging before anything else ──
setup_logging(
    log_level=settings.log_level,
    json_output=(settings.env == "prod"),
)


def create_app() -> FastAPI:
    """Application factory — builds and configures the FastAPI app."""
    application = FastAPI(
        title="ShadowLink AI Service",
        version=settings.version,
        description=(
            "Enterprise-grade AI service: Agent orchestration (ReAct / Plan-and-Execute / MultiAgent), "
            "9-step RAG pipeline, MCP tool protocol, and ambient work mode support."
        ),
        lifespan=lifespan,
        docs_url="/docs" if settings.debug else None,
        redoc_url="/redoc" if settings.debug else None,
        openapi_url="/openapi.json" if settings.debug else None,
    )

    # ── Middleware stack ──
    register_middleware(application)

    # ── Exception handlers ──
    register_exception_handlers(application)

    mount_api_v1_routers(application)

    return application


app = create_app()
