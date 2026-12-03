"""Server-side packet ingestion: Hash -> Idempotency -> Decrypt -> Freshness -> ECDSA -> Settle."""

import asyncio
import logging
import time

from sqlalchemy import select

from app.crypto.device import DeviceCryptoService
from app.crypto.hybrid import HybridCryptoService
from app.db.models import Account
from app.db.session import DatabaseManager
from app.schemas.mesh import IngestResult, MeshPacket
from app.services.idempotency import IdempotencyService
from app.services.settlement import SettlementService

logger = logging.getLogger("upimesh.services.ingestion")


class BridgeIngestionService:
    """Full zero-knowledge ingestion and verification pipeline."""

    def __init__(
        self,
        db: DatabaseManager,
        crypto: HybridCryptoService,
        device_crypto: DeviceCryptoService,
        idempotency: IdempotencyService,
        settlement: SettlementService,
        max_age_seconds: int = 86400,
    ):
        self.db = db
        self.crypto = crypto
        self.device_crypto = device_crypto
        self.idempotency = idempotency
        self.settlement = settlement
        self.max_age_seconds = max_age_seconds

    async def ingest(
        self,
        packet: MeshPacket,
        bridge_node_id: str = "unknown",
        hop_count: int = 0,
    ) -> IngestResult:
        try:
            packet_hash = self.crypto.hash_ciphertext(packet.ciphertext)

            # 1. Atomic Idempotency Gate
            if not await self.idempotency.claim(packet_hash, bridge_node_id):
                logger.info(
                    "DUPLICATE packet %s... from bridge %s — dropped",
                    packet_hash[:12],
                    bridge_node_id,
                )
                return IngestResult(outcome="DUPLICATE_DROPPED", packet_hash=packet_hash)

            # 2. Hybrid RSA-OAEP + AES-GCM Decryption (offloaded off event loop)
            try:
                instruction = await asyncio.to_thread(
                    self.crypto.decrypt, packet.ciphertext
                )
            except Exception as exc:
                logger.warning("Decryption failed for packet %s...: %s", packet_hash[:12], exc)
                await self.idempotency.update_outcome(packet_hash, "INVALID_DECRYPTION")
                return IngestResult(
                    outcome="INVALID",
                    packet_hash=packet_hash,
                    reason="decryption_failed",
                )

            # 3. Anti-Replay Freshness Check
            now_ms = int(time.time() * 1000)
            age_seconds = (now_ms - instruction.signed_at) / 1000.0
            if age_seconds > self.max_age_seconds:
                logger.warning(
                    "Packet %s... too old (%.1fs), rejected", packet_hash[:12], age_seconds
                )
                await self.idempotency.update_outcome(packet_hash, "STALE_PACKET")
                return IngestResult(
                    outcome="INVALID",
                    packet_hash=packet_hash,
                    reason="stale_packet",
                )
            if age_seconds < -300:
                await self.idempotency.update_outcome(packet_hash, "FUTURE_DATED")
                return IngestResult(
                    outcome="INVALID",
                    packet_hash=packet_hash,
                    reason="future_dated",
                )

            # 4. Mandatory Hardware Device ECDSA P-256 Signature Verification
            registered_pub = None
            if self.db.session_factory is not None:
                async with self.db.session_factory() as session:
                    res = await session.execute(
                        select(Account.device_public_key).where(
                            Account.vpa == instruction.sender_vpa
                        )
                    )
                    registered_pub = res.scalar_one_or_none()

            valid_sig = await asyncio.to_thread(
                self.device_crypto.verify_instruction,
                instruction,
                registered_pub,
            )
            if not valid_sig:
                logger.warning(
                    "Invalid or missing device signature for sender %s: packet %s...",
                    instruction.sender_vpa,
                    packet_hash[:12],
                )
                await self.idempotency.update_outcome(packet_hash, "INVALID_SIGNATURE")
                return IngestResult(
                    outcome="INVALID",
                    packet_hash=packet_hash,
                    reason="invalid_device_signature",
                )

            # 5. Atomic Ledger Settlement
            tx, reject_reason = await self.settlement.settle(
                instruction, packet_hash, bridge_node_id, hop_count
            )
            if tx is None or tx.status == "REJECTED":
                await self.idempotency.update_outcome(packet_hash, "REJECTED")
                detail = (
                    f"settlement_rejected_by_ledger:{reject_reason}"
                    if reject_reason
                    else "settlement_rejected_by_ledger"
                )
                return IngestResult(
                    outcome="INVALID",
                    packet_hash=packet_hash,
                    reason=detail,
                )

            await self.idempotency.update_outcome(packet_hash, "SETTLED")
            return IngestResult(
                outcome="SETTLED",
                packet_hash=packet_hash,
                transaction_id=tx.id,
            )

        except Exception as exc:
            logger.exception("Ingestion error: %s", exc)
            return IngestResult(
                outcome="INVALID",
                packet_hash="?",
                reason=f"internal_error: {exc}",
            )
