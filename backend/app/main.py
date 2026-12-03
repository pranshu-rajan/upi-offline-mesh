"""FastAPI entrypoint for the unified UPI Offline Mesh settlement & edge engine."""

import asyncio
import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api import core_router, edge_router
from app.config import Settings, get_settings
from app.crypto import DeviceCryptoService, HybridCryptoService, ServerKeyHolder
from app.db import DatabaseManager
from app.services import (
    BridgeIngestionService,
    DemoService,
    IdempotencyService,
    MeshSimulatorService,
    SettlementService,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
)
logger = logging.getLogger("upimesh.main")


async def _ttl_eviction_loop(idempotency: IdempotencyService) -> None:
    while True:
        await asyncio.sleep(60)
        await idempotency.evict_expired()


def create_app(
    custom_settings: Settings | None = None,
    force_sqlite_memory: bool = False,
) -> FastAPI:
    settings = custom_settings or get_settings()

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        db = DatabaseManager(settings)
        await db.init(force_sqlite_memory=force_sqlite_memory)

        server_keys = ServerKeyHolder(settings)
        server_keys.init()

        hybrid_crypto = HybridCryptoService(server_keys)
        device_crypto = DeviceCryptoService()
        idempotency = IdempotencyService(
            db,
            ttl_seconds=settings.idempotency_ttl_seconds,
            max_cache_size=settings.idempotency_max_cache_size,
        )
        await idempotency.prewarm_from_database()

        settlement = SettlementService(db)
        bridge = BridgeIngestionService(
            db=db,
            crypto=hybrid_crypto,
            device_crypto=device_crypto,
            idempotency=idempotency,
            settlement=settlement,
            max_age_seconds=settings.packet_max_age_seconds,
        )
        mesh = MeshSimulatorService()
        demo = DemoService(settings, db, hybrid_crypto, device_crypto, server_keys)
        await demo.seed_accounts()

        application.state.settings = settings
        application.state.db = db
        application.state.server_keys = server_keys
        application.state.hybrid_crypto = hybrid_crypto
        application.state.device_crypto = device_crypto
        application.state.idempotency = idempotency
        application.state.settlement = settlement
        application.state.bridge = bridge
        application.state.mesh = mesh
        application.state.demo = demo

        reaper_task = asyncio.create_task(_ttl_eviction_loop(idempotency))
        try:
            yield
        finally:
            reaper_task.cancel()
            try:
                await reaper_task
            except asyncio.CancelledError:
                pass
            await db.close()

    application = FastAPI(
        title="UPI Offline Mesh — Python FastAPI Core & Edge Engine",
        description=(
            "Decentralized offline UPI settlement core with RSA-2048 OAEP + AES-256-GCM "
            "hybrid encryption, ECDSA P-256 hardware non-repudiation, atomic idempotency, "
            "and BLE store-and-forward mesh simulation."
        ),
        version="2.0.0",
        lifespan=lifespan,
    )

    allow_wildcard = "*" in settings.cors_origins
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=not allow_wildcard,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    @application.middleware("http")
    async def add_process_time_header(request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        elapsed_ms = (time.perf_counter() - start) * 1000.0
        response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.2f}"
        return response

    application.include_router(core_router)
    application.include_router(edge_router)
    return application


app = create_app()


if __name__ == "__main__":
    import uvicorn

    cfg = get_settings()
    uvicorn.run("app.main:app", host="0.0.0.0", port=cfg.effective_port, reload=False)
