"""ACID ledger settlement with row-level locking, offline limits, and monotonic sequence checks."""

import logging
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Account, Transaction
from app.db.session import DatabaseManager
from app.schemas.mesh import PaymentInstruction

logger = logging.getLogger("upimesh.services.settlement")


class SettlementService:
    """Executes atomic debit/credit ledger updates with anti-fork sequence protection."""

    def __init__(self, db: DatabaseManager):
        self.db = db

    async def settle(
        self,
        instruction: PaymentInstruction,
        packet_hash: str,
        bridge_node_id: str,
        hop_count: int,
    ) -> tuple[Transaction | None, str | None]:
        """
        Attempts to settle a verified payment instruction.
        Returns (Transaction, rejection_reason_or_none).
        """
        if self.db.session_factory is None:
            raise RuntimeError("DatabaseManager is not initialized")

        amount = Decimal(str(instruction.amount)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        if amount <= Decimal("0.00"):
            return None, "amount_must_be_positive"

        if instruction.sender_vpa == instruction.receiver_vpa:
            return None, "sender_and_receiver_cannot_be_identical"

        async with self.db.session_factory() as session:
            async with session.begin():
                vpas = sorted({instruction.sender_vpa, instruction.receiver_vpa})
                stmt = select(Account).where(Account.vpa.in_(vpas)).order_by(Account.vpa)
                if self.db.backend_dialect == "postgresql":
                    stmt = stmt.with_for_update()

                result = await session.execute(stmt)
                loaded = {acc.vpa: acc for acc in result.scalars().all()}

                sender = loaded.get(instruction.sender_vpa)
                if sender is None:
                    return None, f"unknown_sender_vpa:{instruction.sender_vpa}"

                receiver = loaded.get(instruction.receiver_vpa)
                if receiver is None:
                    return None, f"unknown_receiver_vpa:{instruction.receiver_vpa}"

                # 1. Offline Limit Enforcement
                if sender.offline_limit is not None and amount > Decimal(str(sender.offline_limit)):
                    logger.warning(
                        "Offline limit exceeded: %s tried ₹%s (limit ₹%s)",
                        sender.vpa,
                        amount,
                        sender.offline_limit,
                    )
                    tx = await self._record_rejected(
                        session, instruction, packet_hash, bridge_node_id, hop_count
                    )
                    return tx, "EXCEEDS_OFFLINE_LIMIT"

                # 2. Monotonic Sequence Verification (Offline Double-Spend / Fork Defense)
                if instruction.sequence_number is None or instruction.sequence_number <= (
                    sender.last_sequence_number or 0
                ):
                    logger.warning(
                        "Sequence replay/fork detected: sender %s seq=%s <= settled=%s",
                        sender.vpa,
                        instruction.sequence_number,
                        sender.last_sequence_number,
                    )
                    tx = await self._record_rejected(
                        session, instruction, packet_hash, bridge_node_id, hop_count
                    )
                    return tx, "SEQUENCE_REPLAY_FORK"

                # 3. Balance Check
                sender_bal = Decimal(str(sender.balance))
                if sender_bal < amount:
                    logger.warning(
                        "Insufficient balance: %s has ₹%s, tried ₹%s",
                        sender.vpa,
                        sender_bal,
                        amount,
                    )
                    tx = await self._record_rejected(
                        session, instruction, packet_hash, bridge_node_id, hop_count
                    )
                    return tx, "INSUFFICIENT_FUNDS"

                # 4. Update balances, version, and monotonic sequence counter
                receiver_bal = Decimal(str(receiver.balance))
                sender.balance = (sender_bal - amount).quantize(Decimal("0.01"))
                receiver.balance = (receiver_bal + amount).quantize(Decimal("0.01"))
                sender.last_sequence_number = instruction.sequence_number
                sender.version = (sender.version or 0) + 1
                receiver.version = (receiver.version or 0) + 1

                tx = Transaction(
                    packet_hash=packet_hash,
                    sender_vpa=instruction.sender_vpa,
                    receiver_vpa=instruction.receiver_vpa,
                    amount=amount,
                    signed_at=datetime.fromtimestamp(
                        instruction.signed_at / 1000.0, tz=UTC
                    ),
                    settled_at=datetime.now(UTC),
                    bridge_node_id=bridge_node_id,
                    hop_count=hop_count,
                    status="SETTLED",
                )
                session.add(tx)
                await session.flush()

                logger.info(
                    "SETTLED ₹%s from %s to %s (seq=%s, hash=%s..., bridge=%s, hops=%d)",
                    amount,
                    sender.vpa,
                    receiver.vpa,
                    instruction.sequence_number,
                    packet_hash[:12],
                    bridge_node_id,
                    hop_count,
                )
                return tx, None

    @staticmethod
    async def _record_rejected(
        session: AsyncSession,
        instruction: PaymentInstruction,
        packet_hash: str,
        bridge_node_id: str,
        hop_count: int,
    ) -> Transaction:
        tx = Transaction(
            packet_hash=packet_hash,
            sender_vpa=instruction.sender_vpa,
            receiver_vpa=instruction.receiver_vpa,
            amount=Decimal(str(instruction.amount)).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            ),
            signed_at=datetime.fromtimestamp(
                instruction.signed_at / 1000.0, tz=UTC
            ),
            settled_at=datetime.now(UTC),
            bridge_node_id=bridge_node_id,
            hop_count=hop_count,
            status="REJECTED",
        )
        session.add(tx)
        await session.flush()
        return tx
