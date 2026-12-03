"""Async database engine and resilient Supabase PostgreSQL -> SQLite fallback."""

import logging
from collections.abc import AsyncGenerator
from urllib.parse import parse_qs, unquote, urlparse

from sqlalchemy import URL, text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import StaticPool

from app.config import Settings
from app.db.models import Base

logger = logging.getLogger("upimesh.db")


def _normalize_postgres_url(
    raw_url: str,
    username: str | None = None,
    password: str | None = None,
) -> tuple[URL, dict]:
    """Convert postgresql://, postgres://, postgresql+asyncpg://, or jdbc:postgresql:// URLs."""
    cleaned = raw_url.strip()
    if cleaned.startswith("jdbc:"):
        cleaned = cleaned[len("jdbc:") :]
    if cleaned.startswith("postgresql+asyncpg://"):
        cleaned = "postgresql://" + cleaned[len("postgresql+asyncpg://") :]

    parsed = urlparse(cleaned)

    user = unquote(parsed.username) if parsed.username else (username or "postgres")
    pwd = (
        unquote(parsed.password)
        if parsed.password is not None
        else (password or None)
    )
    host = parsed.hostname or "localhost"
    port = parsed.port or 5432
    database = (parsed.path or "/postgres").lstrip("/") or "postgres"

    query_params = parse_qs(parsed.query)
    sslmode = query_params.pop("sslmode", [None])[0]
    flat_query = {k: v[0] for k, v in query_params.items() if v}

    async_url = URL.create(
        drivername="postgresql+asyncpg",
        username=user,
        password=pwd,
        host=host,
        port=port,
        database=database,
        query=flat_query,
    )

    # Supabase transaction pooler (PgBouncer) requires statement_cache_size=0
    connect_args: dict = {"timeout": 8, "statement_cache_size": 0}
    if sslmode in ("require", "verify-ca", "verify-full") or "supabase." in host:
        connect_args["ssl"] = "require"

    return async_url, connect_args


class DatabaseManager:
    """Manages SQLAlchemy async engine, session factory, and fallback lifecycle."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.engine: AsyncEngine | None = None
        self.session_factory: async_sessionmaker[AsyncSession] | None = None
        self.backend_dialect: str = "sqlite"
        self.fallback_reason: str | None = None

    async def init(self, force_sqlite_memory: bool = False) -> None:
        if not force_sqlite_memory and self.settings.raw_postgres_url:
            raw = self.settings.raw_postgres_url.strip()
            if raw.startswith(
                ("postgresql://", "postgres://", "postgresql+asyncpg://", "jdbc:postgresql:")
            ):
                pg_url, connect_args = _normalize_postgres_url(
                    raw,
                    self.settings.spring_datasource_username,
                    self.settings.spring_datasource_password,
                )
                try:
                    logger.info(
                        "Testing connection to PostgreSQL at %s:%s/%s...",
                        pg_url.host,
                        pg_url.port,
                        pg_url.database,
                    )
                    pg_engine = create_async_engine(
                        pg_url,
                        pool_size=10,
                        max_overflow=5,
                        pool_pre_ping=True,
                        connect_args=connect_args,
                    )
                    async with pg_engine.connect() as conn:
                        await conn.execute(text("SELECT 1"))
                    self.engine = pg_engine
                    self.backend_dialect = "postgresql"
                    self.fallback_reason = None
                    self.session_factory = async_sessionmaker(
                        self.engine, expire_on_commit=False
                    )
                    async with self.engine.begin() as conn:
                        await conn.run_sync(Base.metadata.create_all)
                    logger.info("Connected to PostgreSQL (Supabase) successfully.")
                    return
                except Exception as exc:
                    self.fallback_reason = (
                        f"postgres_connection_failed: {type(exc).__name__}: {exc}"
                    )
                    logger.error(
                        "Remote PostgreSQL/Supabase connection failed (%s). "
                        "Falling back to embedded SQLite database.",
                        exc,
                    )
            else:
                self.fallback_reason = "unrecognized_postgres_url_scheme"
        elif not force_sqlite_memory:
            self.fallback_reason = "no_database_url_configured"

        sqlite_url = (
            "sqlite+aiosqlite:///:memory:"
            if force_sqlite_memory
            else f"sqlite+aiosqlite:///{self.settings.sqlite_path.as_posix()}"
        )
        engine_kwargs: dict = {"connect_args": {"check_same_thread": False}}
        if force_sqlite_memory:
            engine_kwargs["poolclass"] = StaticPool

        self.engine = create_async_engine(sqlite_url, **engine_kwargs)
        self.backend_dialect = "sqlite"
        self.session_factory = async_sessionmaker(self.engine, expire_on_commit=False)
        async with self.engine.begin() as conn:
            await conn.execute(text("PRAGMA foreign_keys=ON"))
            if not force_sqlite_memory:
                await conn.execute(text("PRAGMA journal_mode=WAL"))
            await conn.execute(text("PRAGMA busy_timeout=5000"))
            await conn.run_sync(Base.metadata.create_all)
        logger.info("Initialized SQLite fallback engine (%s).", sqlite_url)

    async def ping(self) -> bool:
        if self.engine is None:
            return False
        async with self.engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return True

    async def close(self) -> None:
        if self.engine is not None:
            await self.engine.dispose()
            self.engine = None
            self.session_factory = None

    async def get_session(self) -> AsyncGenerator[AsyncSession, None]:
        if self.session_factory is None:
            raise RuntimeError("DatabaseManager has not been initialized.")
        async with self.session_factory() as session:
            yield session
