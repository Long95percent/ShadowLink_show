"""REST API v1 — HTTP routers live in `routers/`; wiring in `router_registry`."""

from app.api.v1.router_registry import mount_api_v1_routers

__all__ = ["mount_api_v1_routers"]
