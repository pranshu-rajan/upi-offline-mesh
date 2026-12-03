"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

_APP_PARENT = Path(__file__).resolve().parents[1]
ROOT_DIR = _APP_PARENT.parent if _APP_PARENT.name == "backend" else _APP_PARENT


class Settings(BaseSettings):
    """Runtime configuration for the UPI Offline Mesh FastAPI core engine."""

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    port: int = Field(default=8000, alias="PORT")
    server_port: int | None = Field(default=None, alias="SERVER_PORT")

    # CORS origins (comma-separated string or JSON list)
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "https://upi-offline-rho.vercel.app",
        ],
        alias="CORS_ORIGINS",
    )

    # Primary PostgreSQL connection URL (accepts postgresql://, postgres://, jdbc:postgresql://)
    database_url: str | None = Field(default=None, alias="DATABASE_URL")
    supabase_db_url: str | None = Field(default=None, alias="SUPABASE_DB_URL")
    spring_datasource_url: str | None = Field(default=None, alias="SPRING_DATASOURCE_URL")
    spring_datasource_username: str | None = Field(
        default=None, alias="SPRING_DATASOURCE_USERNAME"
    )
    spring_datasource_password: str | None = Field(
        default=None, alias="SPRING_DATASOURCE_PASSWORD"
    )

    # Security & idempotency windows
    idempotency_ttl_seconds: int = Field(default=86400, alias="UPI_MESH_IDEMPOTENCY_TTL_SECONDS")
    idempotency_max_cache_size: int = Field(
        default=50000, alias="UPI_MESH_IDEMPOTENCY_MAX_CACHE_SIZE"
    )
    packet_max_age_seconds: int = Field(default=86400, alias="UPI_MESH_PACKET_MAX_AGE_SECONDS")

    # Optional persistent server RSA-2048 keypair (Base64 DER)
    server_private_key: str | None = Field(default=None, alias="UPI_MESH_SERVER_PRIVATE_KEY")
    server_public_key: str | None = Field(default=None, alias="UPI_MESH_SERVER_PUBLIC_KEY")

    # Local fallback DB and keystore file paths
    sqlite_path: Path = Field(default=ROOT_DIR / "upimesh_local.db")
    server_keystore_path: Path = Field(default=ROOT_DIR / ".server_keystore.properties")
    demo_device_keystore_path: Path = Field(default=ROOT_DIR / ".demo_device_keystore.json")

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _parse_cors_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value

    @property
    def effective_port(self) -> int:
        return self.server_port or self.port

    @property
    def raw_postgres_url(self) -> str | None:
        return self.database_url or self.supabase_db_url or self.spring_datasource_url


@lru_cache
def get_settings() -> Settings:
    return Settings()
