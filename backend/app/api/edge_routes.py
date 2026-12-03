"""Unified Edge Gateway and Health/Readiness endpoints."""

import asyncio
import time
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException

from app.api.deps import get_bridge_service, get_db
from app.db import DatabaseManager
from app.schemas.mesh import DuplicateStormRequest, EdgeIngestResponse, MeshPacket
from app.services import BridgeIngestionService

router = APIRouter(tags=["Edge Bridge Gateway & Health"])


@router.get("/")
async def root(db: DatabaseManager = Depends(get_db)) -> dict[str, Any]:
    return {
        "service": "UPI Offline Mesh — Python FastAPI Core & Edge Engine",
        "version": "2.0.0",
        "status": "UP",
        "databaseDialect": db.backend_dialect,
        "endpoints": {
            "docs": "/docs",
            "health": "/health",
            "ready": "/ready",
            "serverKey": "/api/server-key",
            "accounts": "/api/accounts",
            "transactions": "/api/transactions",
            "meshState": "/api/mesh/state",
        },
    }


@router.get("/health")
async def health_check(db: DatabaseManager = Depends(get_db)) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "status": "UP",
        "service": "upi-offline-mesh-python-core",
        "databaseDialect": db.backend_dialect,
        "timestamp": time.time(),
    }
    if db.fallback_reason:
        payload["databaseFallbackReason"] = db.fallback_reason
    return payload


@router.get("/ready")
async def readiness_check(db: DatabaseManager = Depends(get_db)) -> dict[str, Any]:
    try:
        ok = await db.ping()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Database not ready: {exc}") from exc
    if not ok:
        raise HTTPException(status_code=503, detail="Database engine not initialized")
    return {"status": "READY", "databaseDialect": db.backend_dialect}


@router.get("/info")
async def gateway_info(db: DatabaseManager = Depends(get_db)) -> dict[str, Any]:
    return {
        "gatewayMode": "UNIFIED_CORE_AND_EDGE_COLLECTOR",
        "engine": "Python 3.11 / FastAPI",
        "databaseDialect": db.backend_dialect,
        "supportedAlgorithms": [
            "RSA-2048-OAEP",
            "AES-256-GCM",
            "ECDSA-secp256r1",
        ],
    }


@router.post("/api/edge/ingest", response_model=EdgeIngestResponse)
async def edge_ingest_packet(
    packet: MeshPacket,
    x_bridge_node_id: str = Header("edge-gateway-pos-1", alias="X-Bridge-Node-Id"),
    x_hop_count: int = Header(3, alias="X-Hop-Count"),
    bridge: BridgeIngestionService = Depends(get_bridge_service),
) -> EdgeIngestResponse:
    res = await bridge.ingest(packet, x_bridge_node_id, x_hop_count)
    return EdgeIngestResponse(
        gateway_id=x_bridge_node_id,
        edge_timestamp=time.time(),
        backend_status=200,
        result=res.model_dump(by_alias=True),
    )


@router.post("/api/edge/duplicate-storm-sim")
async def simulate_duplicate_storm(
    payload: DuplicateStormRequest,
    bridge: BridgeIngestionService = Depends(get_bridge_service),
) -> dict[str, Any]:
    async def single_upload(node_id: str) -> dict[str, Any]:
        res = await bridge.ingest(payload.packet, node_id, 3)
        return {
            "nodeId": node_id,
            "status": 200,
            "response": res.model_dump(by_alias=True),
        }

    tasks = [single_upload(f"edge-scanner-{i + 1}") for i in range(payload.bridge_count)]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    formatted = [
        {"error": str(r)} if isinstance(r, Exception) else r
        for r in results
    ]
    return {
        "concurrentUploadsFired": payload.bridge_count,
        "results": formatted,
    }
