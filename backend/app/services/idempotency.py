"""Dual-tier atomic idempotency service (PostgreSQL/SQLite atomic claim + memory fast-path)."""

import logging
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from app.db.models import IdempotencyRecord
from app.db.session import DatabaseManager

logger = logging.getLogger("upimesh.services.idempotency")


class IdempotencyService:
    """
    Tier 1 (In-memory dict): sub-microsecond duplicate drop for hot traffic.
    Tier 2 (Authoritative DB ON CONFLICT DO NOTHING): cluster-wide atomic claim
    safe across concurrent async tasks and multiple Uvicorn worker processes.
    """

    def __init__(
        self,
        db: DatabaseManager,
        ttl_seconds: int = 86400,
        max_cache_size: int = 50000,
    ):
        self.db = db
        self.ttl_seconds = ttl_seconds
        self.max_cache_size = max_cache_size
        self._seen: dict[str, datetime] = {}

    async def prewarm_from_database(self) -> None:
        if self.db.session_factory is None:
            return
        try:
            cutoff = datetime.now(UTC) - timedelta(seconds=self.ttl_seconds)
            async with self.db.session_factory() as session:
                stmt = select(IdempotencyRecord).where(IdempotencyRecord.claimed_at > cutoff)
                result = await session.execute(stmt)
                records = result.scalars().all()
                for rec in records:
                    claimed = rec.claimed_at
                    if claimed.tzinfo is None:
                        claimed = claimed.replace(tzinfo=UTC)
                    self._seen[rec.packet_hash] = claimed
                logger.info(
                    "Prewarmed idempotency cache with %d entries (TTL: %ds)",
                    len(records),
                    self.ttl_seconds,
                )
        except Exception as exc:
            logger.warning("Could not prewarm idempotency cache: %s", exc)

    async def claim(self, packet_hash: str, bridge_node_id: str = "unknown") -> bool:
        now = datetime.now(UTC)

        # Tier 1 fast-path check
        existing_ts = self._seen.get(packet_hash)
        if existing_ts is not None:
            if (now - existing_ts).total_seconds() <= self.ttl_seconds:
                return False
            self._seen.pop(packet_hash, None)

        # Tier 2 authoritative atomic DB claim
        if self.db.session_factory is not None:
            async with self.db.session_factory() as session:
                async with session.begin():
                    insert_fn = (
                        pg_insert
                        if self.db.backend_dialect == "postgresql"
                        else sqlite_insert
                    )
                    stmt = (
                        insert_fn(IdempotencyRecord)
                        .values(
                            packet_hash=packet_hash,
                            claimed_at=now,
                            outcome="CLAIMED",
                            bridge_node_id=bridge_node_id,
                        )
                        .on_conflict_do_nothing(index_elements=["packet_hash"])
                        .returning(IdempotencyRecord.packet_hash)
                    )
                    res = await session.execute(stmt)
                    claimed_hash = res.scalar_one_or_none()
                    if claimed_hash is None:
                        self._seen[packet_hash] = now
                        return False

        self._remember(packet_hash, now)
        return True

    def _remember(self, packet_hash: str, timestamp: datetime) -> None:
        if len(self._seen) >= self.max_cache_size and packet_hash not in self._seen:
            # Evict oldest inserted key to keep in-memory cache bounded
            oldest_key = next(iter(self._seen))
            self._seen.pop(oldest_key, None)
        self._seen[packet_hash] = timestamp

    async def update_outcome(self, packet_hash: str, outcome: str) -> None:
        if not packet_hash or self.db.session_factory is None:
            return
        try:
            async with self.db.session_factory() as session:
                async with session.begin():
                    stmt = (
                        update(IdempotencyRecord)
                        .where(IdempotencyRecord.packet_hash == packet_hash)
                        .values(outcome=outcome)
                    )
                    await session.execute(stmt)
        except Exception as exc:
            logger.debug("Could not update idempotency record outcome: %s", exc)

    def size(self) -> int:
        return len(self._seen)

    async def evict_expired(self) -> None:
        cutoff = datetime.now(UTC) - timedelta(seconds=self.ttl_seconds)
        expired_keys = [k for k, ts in self._seen.items() if ts < cutoff]
        for k in expired_keys:
            self._seen.pop(k, None)

        if self.db.session_factory is not None:
            try:
                async with self.db.session_factory() as session:
                    async with session.begin():
                        stmt = delete(IdempotencyRecord).where(
                            IdempotencyRecord.claimed_at < cutoff
                        )
                        res = await session.execute(stmt)
                        if res.rowcount:
                            logger.debug("Evicted %d expired idempotency records", res.rowcount)
            except Exception as exc:
                logger.debug("Could not evict expired DB idempotency records: %s", exc)

    async def clear(self) -> None:
        self._seen.clear()
        if self.db.session_factory is not None:
            try:
                async with self.db.session_factory() as session:
                    async with session.begin():
                        await session.execute(delete(IdempotencyRecord))
            except Exception as exc:
                logger.debug("Could not clear DB idempotency records: %s", exc)
