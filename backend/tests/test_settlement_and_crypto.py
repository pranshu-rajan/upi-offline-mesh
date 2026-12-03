"""Concurrency, cryptographic, and API integration tests."""

import asyncio
import base64
import time
import uuid
from decimal import Decimal

import pytest
from app.db.models import Account
from app.db.session import _normalize_postgres_url
from app.schemas.mesh import MeshPacket, PaymentInstruction
from sqlalchemy import select


@pytest.mark.asyncio
async def test_single_packet_delivered_by_three_bridges_settles_exactly_once(app_instance):
    db = app_instance.state.db
    demo = app_instance.state.demo
    bridge = app_instance.state.bridge

    async with db.session_factory() as session:
        alice_before = (
            await session.execute(select(Account.balance).where(Account.vpa == "alice@demo"))
        ).scalar_one()
        bob_before = (
            await session.execute(select(Account.balance).where(Account.vpa == "bob@demo"))
        ).scalar_one()

    packet = await demo.create_packet(
        "alice@demo", "bob@demo", Decimal("100.00"), "1234", ttl=5
    )

    # Release 3 concurrent bridge uploads simultaneously
    results = await asyncio.gather(
        bridge.ingest(packet, "bridge-0", 3),
        bridge.ingest(packet, "bridge-1", 3),
        bridge.ingest(packet, "bridge-2", 3),
    )

    outcomes = [r.outcome for r in results]
    assert outcomes.count("SETTLED") == 1, f"Expected 1 SETTLED, got {outcomes}"
    assert outcomes.count("DUPLICATE_DROPPED") == 2, f"Expected 2 DUPLICATE_DROPPED, got {outcomes}"

    async with db.session_factory() as session:
        alice_after = (
            await session.execute(select(Account.balance).where(Account.vpa == "alice@demo"))
        ).scalar_one()
        bob_after = (
            await session.execute(select(Account.balance).where(Account.vpa == "bob@demo"))
        ).scalar_one()

    assert Decimal(str(alice_after)) == Decimal(str(alice_before)) - Decimal("100.00")
    assert Decimal(str(bob_after)) == Decimal(str(bob_before)) + Decimal("100.00")


@pytest.mark.asyncio
async def test_tampered_ciphertext_is_rejected(app_instance):
    demo = app_instance.state.demo
    bridge = app_instance.state.bridge

    packet = await demo.create_packet(
        "alice@demo", "bob@demo", Decimal("50.00"), "1234", ttl=5
    )

    mid = len(packet.ciphertext) // 2
    flipped_char = "B" if packet.ciphertext[mid] == "A" else "A"
    packet.ciphertext = packet.ciphertext[:mid] + flipped_char + packet.ciphertext[mid + 1 :]

    res = await bridge.ingest(packet, "bridge-x", 1)
    assert res.outcome == "INVALID"
    assert res.reason == "decryption_failed"


@pytest.mark.asyncio
async def test_encrypt_decrypt_round_trip(app_instance):
    crypto = app_instance.state.hybrid_crypto
    server_keys = app_instance.state.server_keys

    original = PaymentInstruction(
        sender_vpa="alice@demo",
        receiver_vpa="bob@demo",
        amount=Decimal("123.45"),
        pin_hash="abcdef",
        nonce="nonce-1",
        signed_at=int(time.time() * 1000),
        sequence_number=1,
        device_signature="sig-sample",
        device_public_key="pubkey-sample",
    )

    ct = crypto.encrypt(original, server_keys.public_key)
    decrypted = crypto.decrypt(ct)

    assert decrypted.sender_vpa == original.sender_vpa
    assert decrypted.receiver_vpa == original.receiver_vpa
    assert Decimal(str(decrypted.amount)) == original.amount
    assert decrypted.nonce == original.nonce
    assert decrypted.sequence_number == original.sequence_number


@pytest.mark.asyncio
async def test_forged_device_signature_is_rejected(app_instance):
    db = app_instance.state.db
    demo = app_instance.state.demo
    bridge = app_instance.state.bridge

    async with db.session_factory() as session:
        last_seq = (
            await session.execute(
                select(Account.last_sequence_number).where(Account.vpa == "alice@demo")
            )
        ).scalar_one()

    forged_sig = base64.b64encode(b"FORGED_ADVERSARIAL_SIG").decode("ascii")
    forged_pkt = await demo.create_custom_packet(
        "alice@demo", "bob@demo", Decimal("75.00"), "1234", 5, last_seq + 1, forged_sig
    )

    res = await bridge.ingest(forged_pkt, "adversary-node", 1)
    assert res.outcome == "INVALID"
    assert res.reason == "invalid_device_signature"


@pytest.mark.asyncio
async def test_missing_device_signature_is_rejected(app_instance):
    crypto = app_instance.state.hybrid_crypto
    server_keys = app_instance.state.server_keys
    bridge = app_instance.state.bridge

    unsigned = PaymentInstruction(
        sender_vpa="alice@demo",
        receiver_vpa="bob@demo",
        amount=Decimal("25.00"),
        pin_hash="deadbeef",
        nonce=str(uuid.uuid4()),
        signed_at=int(time.time() * 1000),
        sequence_number=999,
        device_signature="",
        device_public_key=None,
    )
    ct = crypto.encrypt(unsigned, server_keys.public_key)
    pkt = MeshPacket(
        packet_id=str(uuid.uuid4()),
        ttl=5,
        created_at=unsigned.signed_at,
        ciphertext=ct,
    )
    res = await bridge.ingest(pkt, "rogue-node", 1)
    assert res.outcome == "INVALID"
    assert res.reason == "invalid_device_signature"


@pytest.mark.asyncio
async def test_offline_double_spend_sequence_fork_is_rejected(app_instance):
    db = app_instance.state.db
    demo = app_instance.state.demo
    bridge = app_instance.state.bridge

    async with db.session_factory() as session:
        last_seq = (
            await session.execute(
                select(Account.last_sequence_number).where(Account.vpa == "alice@demo")
            )
        ).scalar_one()
    fork_seq = last_seq + 1

    pkt1 = await demo.create_custom_packet(
        "alice@demo", "bob@demo", Decimal("40.00"), "1234", 5, fork_seq, None
    )
    pkt2 = await demo.create_custom_packet(
        "alice@demo", "carol@demo", Decimal("40.00"), "1234", 5, fork_seq, None
    )

    r1 = await bridge.ingest(pkt1, "bridge-alpha", 2)
    assert r1.outcome == "SETTLED"

    r2 = await bridge.ingest(pkt2, "bridge-beta", 2)
    assert r2.outcome == "INVALID"
    assert r2.reason is not None and "settlement_rejected_by_ledger" in r2.reason


@pytest.mark.asyncio
async def test_end_to_end_api_and_edge_storm(client):
    root_res = await client.get("/")
    assert root_res.status_code == 200
    assert root_res.json()["status"] == "UP"

    health = await client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "UP"

    key_res = await client.get("/api/server-key")
    assert key_res.status_code == 200
    assert "publicKey" in key_res.json()

    send_res = await client.post(
        "/api/demo/send",
        json={
            "senderVpa": "alice@demo",
            "receiverVpa": "bob@demo",
            "amount": 250,
            "pin": "1234",
            "ttl": 5,
            "startDevice": "phone-alice",
        },
    )
    assert send_res.status_code == 200
    assert send_res.json()["ciphertext"]

    # Gossip across 3 physical BLE hops (alice -> stranger1/2 -> stranger3 -> bridge)
    g1 = await client.post("/api/mesh/gossip")
    assert g1.status_code == 200 and g1.json()["transfers"] > 0
    g2 = await client.post("/api/mesh/gossip")
    assert g2.status_code == 200 and g2.json()["transfers"] > 0
    g3 = await client.post("/api/mesh/gossip")
    assert g3.status_code == 200 and g3.json()["transfers"] > 0

    flush = await client.post("/api/mesh/flush")
    assert flush.status_code == 200
    assert any(r["outcome"] == "SETTLED" for r in flush.json()["results"])

    # Edge duplicate storm on a new packet
    send2 = await client.post(
        "/api/demo/send",
        json={
            "senderVpa": "bob@demo",
            "receiverVpa": "carol@demo",
            "amount": 100,
            "pin": "1234",
            "ttl": 5,
            "startDevice": "phone-bob",
        },
    )
    assert send2.status_code == 200
    storm_res = await client.post(
        "/api/edge/duplicate-storm-sim",
        json={
            "packet": {
                "packetId": send2.json()["packetId"],
                "ttl": 3,
                "createdAt": int(time.time() * 1000),
                "ciphertext": send2.json()["ciphertext"],
            },
            "bridgeCount": 5,
        },
    )
    assert storm_res.status_code == 200
    storm_outcomes = [r["response"]["outcome"] for r in storm_res.json()["results"]]
    assert storm_outcomes.count("SETTLED") == 1
    assert storm_outcomes.count("DUPLICATE_DROPPED") == 4

    # Attack demo endpoints
    ds = await client.post("/api/demo/double-spend-attack")
    assert ds.status_code == 200
    assert ds.json()["firstAttempt"]["outcome"] == "SETTLED"
    assert ds.json()["secondConflictingAttempt"]["outcome"] == "INVALID"

    fs = await client.post("/api/demo/forged-signature-attack")
    assert fs.status_code == 200
    assert fs.json()["outcome"] == "INVALID"
    assert fs.json()["reason"] == "invalid_device_signature"

    # Accounts and transactions list
    accs = await client.get("/api/accounts")
    assert accs.status_code == 200
    assert len(accs.json()) == 4

    txs = await client.get("/api/transactions")
    assert txs.status_code == 200
    assert len(txs.json()) >= 2


def test_normalize_postgres_url_supports_supabase_pooler_and_jdbc():
    url, args = _normalize_postgres_url(
        "postgresql://postgres.abc:p%40ss@aws-0-ap-south-1.pooler.supabase.com:6543/postgres"
    )
    assert url.drivername == "postgresql+asyncpg"
    assert url.host == "aws-0-ap-south-1.pooler.supabase.com"
    assert url.port == 6543
    assert url.password == "p@ss"
    assert args.get("ssl") == "require"
    assert args.get("statement_cache_size") == 0

    jdbc_url, jdbc_args = _normalize_postgres_url(
        "jdbc:postgresql://db.xyz.supabase.co:5432/postgres?sslmode=require",
        username="postgres",
        password="secret#1",
    )
    assert jdbc_url.drivername == "postgresql+asyncpg"
    assert jdbc_url.password == "secret#1"
    assert jdbc_args.get("ssl") == "require"
