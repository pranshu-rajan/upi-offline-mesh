"""FastAPI dependency providers for shared application services."""

from fastapi import Request

from app.crypto import ServerKeyHolder
from app.db import DatabaseManager
from app.services import (
    BridgeIngestionService,
    DemoService,
    IdempotencyService,
    MeshSimulatorService,
)


def get_db(request: Request) -> DatabaseManager:
    return request.app.state.db


def get_server_keys(request: Request) -> ServerKeyHolder:
    return request.app.state.server_keys


def get_demo_service(request: Request) -> DemoService:
    return request.app.state.demo


def get_mesh_service(request: Request) -> MeshSimulatorService:
    return request.app.state.mesh


def get_bridge_service(request: Request) -> BridgeIngestionService:
    return request.app.state.bridge


def get_idempotency_service(request: Request) -> IdempotencyService:
    return request.app.state.idempotency
