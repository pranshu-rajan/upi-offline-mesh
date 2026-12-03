"""SQLAlchemy ORM models matching supabase/schema.sql."""

from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def utc_now() -> datetime:
    return datetime.now(UTC)


class Base(DeclarativeBase):
    pass


class Account(Base):
    """Bank account ledger entity with optimistic version and monotonic sequence tracking."""

    __tablename__ = "accounts"
    __table_args__ = (CheckConstraint("balance >= 0", name="ck_accounts_balance_nonneg"),)

    vpa: Mapped[str] = mapped_column(String(64), primary_key=True)
    holder_name: Mapped[str] = mapped_column(String(128), nullable=False)
    balance: Mapped[Decimal] = mapped_column(Numeric(19, 2), nullable=False)
    version: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    device_public_key: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_sequence_number: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    offline_limit: Mapped[Decimal | None] = mapped_column(
        Numeric(19, 2), nullable=True, default=Decimal("5000.00")
    )


class Transaction(Base):
    """Immutable financial ledger entry for settled or rejected offline transactions."""

    __tablename__ = "transactions"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_transactions_amount_pos"),
        Index("idx_transactions_packet_hash", "packet_hash"),
        Index("idx_transactions_sender_vpa", "sender_vpa"),
        Index("idx_transactions_receiver_vpa", "receiver_vpa"),
        Index("idx_transactions_settled_at", "settled_at"),
    )

    # Use Integer on SQLite for autoincrement compatibility, BigInteger on Postgres
    id: Mapped[int] = mapped_column(
        BigInteger().with_variant(Integer, "sqlite"),
        primary_key=True,
        autoincrement=True,
    )
    packet_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    sender_vpa: Mapped[str] = mapped_column(
        String(64), ForeignKey("accounts.vpa", ondelete="RESTRICT"), nullable=False
    )
    receiver_vpa: Mapped[str] = mapped_column(
        String(64), ForeignKey("accounts.vpa", ondelete="RESTRICT"), nullable=False
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(19, 2), nullable=False)
    signed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    settled_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    bridge_node_id: Mapped[str] = mapped_column(String(64), nullable=False)
    hop_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="SETTLED")


class IdempotencyRecord(Base):
    """Durable deduplication audit ledger keyed by SHA-256 of ciphertext."""

    __tablename__ = "idempotency_records"
    __table_args__ = (Index("idx_idempotency_claimed_at", "claimed_at"),)

    packet_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    claimed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    outcome: Mapped[str] = mapped_column(String(32), nullable=False, default="CLAIMED")
    bridge_node_id: Mapped[str | None] = mapped_column(String(64), nullable=True)


class MeshAuditLog(Base):
    """Optional edge packet observation tracker matching supabase/schema.sql."""

    __tablename__ = "mesh_audit_logs"

    id: Mapped[int] = mapped_column(
        BigInteger().with_variant(Integer, "sqlite"),
        primary_key=True,
        autoincrement=True,
    )
    packet_id: Mapped[str] = mapped_column(String(64), nullable=False)
    event_type: Mapped[str] = mapped_column(String(32), nullable=False)
    device_id: Mapped[str] = mapped_column(String(64), nullable=False)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
