"""Pytest fixtures for UPI Offline Mesh Python backend."""

from collections.abc import AsyncGenerator
from pathlib import Path

import pytest_asyncio
from app.config import Settings
from app.main import create_app
from httpx import ASGITransport, AsyncClient


@pytest_asyncio.fixture
async def app_instance(tmp_path: Path):
    settings = Settings(
        server_keystore_path=tmp_path / ".server_keystore.properties",
        demo_device_keystore_path=tmp_path / ".demo_device_keystore.json",
        database_url=None,
        supabase_db_url=None,
        spring_datasource_url=None,
    )
    app = create_app(custom_settings=settings, force_sqlite_memory=True)
    async with app.router.lifespan_context(app):
        yield app


@pytest_asyncio.fixture
async def client(app_instance) -> AsyncGenerator[AsyncClient, None]:
    transport = ASGITransport(app=app_instance)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
