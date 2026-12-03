"""API routers package."""

from app.api.core_routes import router as core_router
from app.api.edge_routes import router as edge_router

__all__ = ["core_router", "edge_router"]
