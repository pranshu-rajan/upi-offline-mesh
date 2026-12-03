"""Pydantic schemas with camelCase JSON parity for the Next.js dashboard."""

from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_serializer


def to_camel(string: str) -> str:
    parts = string.split("_")
    return parts[0] + "".join(word.capitalize() for word in parts[1:])


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class MeshPacket(CamelModel):
    packet_id: str = Field(..., min_length=1, description="UUID of the packet")
    ttl: int = Field(5, ge=0, description="Hops remaining")
    created_at: int = Field(..., description="Epoch millis when sender created the packet")
    ciphertext: str = Field(..., min_length=1, description="Base64 hybrid encrypted blob")


class PaymentInstruction(CamelModel):
    sender_vpa: str
    receiver_vpa: str
    amount: Decimal
    pin_hash: str
    nonce: str
    signed_at: int
    sequence_number: int | None = None
    device_signature: str | None = None
    device_public_key: str | None = None


class DemoSendRequest(CamelModel):
    sender_vpa: str = Field(..., min_length=3, max_length=64)
    receiver_vpa: str = Field(..., min_length=3, max_length=64)
    amount: Decimal = Field(..., gt=0)
    pin: str = Field(default="1234", min_length=4, max_length=12)
    ttl: int | None = Field(default=5, ge=0, le=20)
    start_device: str | None = Field(default="phone-alice", min_length=1, max_length=64)


class MoveDeviceRequest(CamelModel):
    device_id: str
    x: float
    y: float
    has_internet: bool | None = None


class IngestResult(CamelModel):
    outcome: str
    packet_hash: str
    reason: str | None = None
    transaction_id: int | None = None


class AccountOut(CamelModel):
    vpa: str
    holder_name: str
    balance: Decimal
    version: int
    device_public_key: str | None = None
    last_sequence_number: int = 0
    offline_limit: Decimal | None = Decimal("5000.00")

    @field_serializer("balance", "offline_limit")
    def serialize_decimal(self, value: Decimal | None) -> float | None:
        return float(value) if value is not None else None


class TransactionOut(CamelModel):
    id: int
    packet_hash: str
    sender_vpa: str
    receiver_vpa: str
    amount: Decimal
    signed_at: datetime
    settled_at: datetime
    bridge_node_id: str
    hop_count: int
    status: str

    @field_serializer("amount")
    def serialize_amount(self, value: Decimal) -> float:
        return float(value)


class EdgeIngestResponse(CamelModel):
    gateway_id: str
    edge_timestamp: float
    backend_status: int
    result: dict[str, Any]


class DuplicateStormRequest(CamelModel):
    packet: MeshPacket
    bridge_count: int = Field(3, ge=1, le=10)
