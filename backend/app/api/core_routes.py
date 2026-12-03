"""Core REST API endpoints (/api/*) with dependency injection."""

import asyncio
import base64
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import desc, select

from app.api.deps import (
    get_bridge_service,
    get_db,
    get_demo_service,
    get_idempotency_service,
    get_mesh_service,
    get_server_keys,
)
from app.crypto import ServerKeyHolder
from app.db import Account, DatabaseManager, Transaction
from app.schemas.mesh import (
    AccountOut,
    DemoSendRequest,
    IngestResult,
    MeshPacket,
    MoveDeviceRequest,
    TransactionOut,
)
from app.services import (
    BridgeIngestionService,
    DemoService,
    IdempotencyService,
    MeshSimulatorService,
)

router = APIRouter(prefix="/api", tags=["Core Settlement & Mesh API"])


@router.get("/server-key")
async def get_server_public_key(
    server_keys: ServerKeyHolder = Depends(get_server_keys),
) -> dict[str, str]:
    return {
        "publicKey": server_keys.get_public_key_base64(),
        "algorithm": "RSA-2048 / OAEP-SHA256",
        "deviceSignatureScheme": "ECDSA secp256r1 (SHA256withECDSA)",
        "hybridScheme": "RSA-OAEP encrypts an ephemeral AES-256-GCM session key",
    }


@router.post("/demo/send")
async def demo_send(
    req: DemoSendRequest,
    demo: DemoService = Depends(get_demo_service),
    mesh: MeshSimulatorService = Depends(get_mesh_service),
) -> dict[str, Any]:
    ttl = req.ttl if req.ttl is not None else 5
    packet = await demo.create_packet(req.sender_vpa, req.receiver_vpa, req.amount, req.pin, ttl)
    start_device = req.start_device or "phone-alice"
    try:
        mesh.inject(start_device, packet)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    preview = packet.ciphertext[:64] + "..." if len(packet.ciphertext) > 64 else packet.ciphertext
    return {
        "packetId": packet.packet_id,
        "ciphertextPreview": preview,
        "ciphertext": packet.ciphertext,
        "ttl": packet.ttl,
        "injectedAt": start_device,
    }


@router.post("/demo/double-spend-attack")
async def demo_double_spend_attack(
    db: DatabaseManager = Depends(get_db),
    demo: DemoService = Depends(get_demo_service),
    bridge: BridgeIngestionService = Depends(get_bridge_service),
) -> dict[str, Any]:
    assert db.session_factory is not None
    async with db.session_factory() as session:
        res = await session.execute(select(Account).where(Account.vpa == "alice@demo"))
        alice = res.scalar_one_or_none()
        if alice is None:
            raise HTTPException(status_code=404, detail="alice@demo account not found")
        attack_seq = (alice.last_sequence_number or 0) + 1

    pkt1 = await demo.create_custom_packet(
        "alice@demo", "bob@demo", Decimal("200.00"), "1234", 5, attack_seq, None
    )
    pkt2 = await demo.create_custom_packet(
        "alice@demo", "carol@demo", Decimal("200.00"), "1234", 5, attack_seq, None
    )

    res1 = await bridge.ingest(pkt1, "bridge-node-1", 2)
    res2 = await bridge.ingest(pkt2, "bridge-node-2", 2)

    return {
        "firstAttempt": {
            "packetId": pkt1.packet_id,
            "outcome": res1.outcome,
            "reason": res1.reason or "SUCCESS",
        },
        "secondConflictingAttempt": {
            "packetId": pkt2.packet_id,
            "outcome": res2.outcome,
            "reason": res2.reason or "",
        },
        "explanation": (
            "Second payment rejected due to monotonic sequence counter check, "
            "neutralizing the offline double-spending attack!"
        ),
    }


@router.post("/demo/forged-signature-attack")
async def demo_forged_signature_attack(
    db: DatabaseManager = Depends(get_db),
    demo: DemoService = Depends(get_demo_service),
    bridge: BridgeIngestionService = Depends(get_bridge_service),
) -> dict[str, Any]:
    assert db.session_factory is not None
    async with db.session_factory() as session:
        res = await session.execute(select(Account).where(Account.vpa == "alice@demo"))
        alice = res.scalar_one_or_none()
        if alice is None:
            raise HTTPException(status_code=404, detail="alice@demo account not found")
        next_seq = (alice.last_sequence_number or 0) + 1

    fake_sig = base64.b64encode(b"FORGED_ADVERSARIAL_DEVICE_SIGNATURE").decode("ascii")
    packet = await demo.create_custom_packet(
        "alice@demo", "bob@demo", Decimal("350.00"), "1234", 5, next_seq, fake_sig
    )
    res = await bridge.ingest(packet, "rogue-mesh-node", 1)

    return {
        "packetId": packet.packet_id,
        "outcome": res.outcome,
        "reason": res.reason or "",
        "defenseMechanism": "ECDSA P-256 Device Hardware Non-Repudiation Check",
    }


@router.get("/mesh/state")
async def mesh_state(
    mesh: MeshSimulatorService = Depends(get_mesh_service),
    idempotency: IdempotencyService = Depends(get_idempotency_service),
) -> dict[str, Any]:
    device_data = [
        {
            "deviceId": d.device_id,
            "role": d.role,
            "hasInternet": d.has_internet,
            "packetCount": d.packet_count(),
            "battery": d.battery_percent,
            "x": d.x,
            "y": d.y,
            "packetIds": [p.packet_id[:8] for p in d.held_packets.values()],
        }
        for d in mesh.get_devices()
    ]
    return {
        "devices": device_data,
        "idempotencyCacheSize": idempotency.size(),
    }


@router.get("/mesh/topology")
async def mesh_topology(
    mesh: MeshSimulatorService = Depends(get_mesh_service),
) -> dict[str, Any]:
    return mesh.get_dynamic_topology()


@router.post("/mesh/move-device")
async def move_device(
    req: MoveDeviceRequest,
    mesh: MeshSimulatorService = Depends(get_mesh_service),
) -> dict[str, Any]:
    ok = mesh.move_device(req.device_id, req.x, req.y, req.has_internet)
    return {"updated": ok, "deviceId": req.device_id}


@router.post("/mesh/gossip")
async def mesh_gossip(
    mesh: MeshSimulatorService = Depends(get_mesh_service),
) -> dict[str, Any]:
    transfers, device_counts = mesh.gossip_once()
    return {"transfers": transfers, "deviceCounts": device_counts}


@router.post("/mesh/flush")
async def mesh_flush(
    mesh: MeshSimulatorService = Depends(get_mesh_service),
    bridge: BridgeIngestionService = Depends(get_bridge_service),
) -> dict[str, Any]:
    uploads = mesh.collect_bridge_uploads()

    async def process_upload(bridge_node_id: str, pkt: MeshPacket) -> dict[str, Any]:
        hop_count = max(0, 5 - pkt.ttl)
        res = await bridge.ingest(pkt, bridge_node_id, hop_count)
        return {
            "bridgeNode": bridge_node_id,
            "packetId": pkt.packet_id[:8],
            "outcome": res.outcome,
            "reason": res.reason or "",
            "transactionId": res.transaction_id if res.transaction_id is not None else -1,
        }

    results = await asyncio.gather(
        *(process_upload(node_id, pkt) for node_id, pkt in uploads)
    )
    mesh.clear_bridge_buffers()

    return {
        "uploadsAttempted": len(uploads),
        "results": list(results),
    }


@router.post("/mesh/reset")
async def mesh_reset(
    mesh: MeshSimulatorService = Depends(get_mesh_service),
    idempotency: IdempotencyService = Depends(get_idempotency_service),
) -> dict[str, str]:
    mesh.reset_mesh()
    await idempotency.clear()
    return {"status": "mesh and idempotency cache cleared"}


@router.post("/bridge/ingest", response_model=IngestResult)
async def ingest(
    packet: MeshPacket,
    x_bridge_node_id: str = Header("unknown", alias="X-Bridge-Node-Id"),
    x_hop_count: int = Header(0, alias="X-Hop-Count"),
    bridge: BridgeIngestionService = Depends(get_bridge_service),
) -> IngestResult:
    return await bridge.ingest(packet, x_bridge_node_id, x_hop_count)


@router.get("/accounts", response_model=list[AccountOut])
async def list_accounts(
    db: DatabaseManager = Depends(get_db),
) -> list[AccountOut]:
    assert db.session_factory is not None
    async with db.session_factory() as session:
        res = await session.execute(select(Account).order_by(Account.vpa))
        return [AccountOut.model_validate(a) for a in res.scalars().all()]


@router.get("/transactions", response_model=list[TransactionOut])
async def list_transactions(
    db: DatabaseManager = Depends(get_db),
) -> list[TransactionOut]:
    assert db.session_factory is not None
    async with db.session_factory() as session:
        res = await session.execute(
            select(Transaction).order_by(desc(Transaction.id)).limit(20)
        )
        return [TransactionOut.model_validate(t) for t in res.scalars().all()]
