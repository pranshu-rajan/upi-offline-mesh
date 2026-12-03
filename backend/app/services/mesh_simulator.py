"""Simulated Bluetooth Low Energy (BLE) store-and-forward mesh network."""

import logging
import math
from dataclasses import dataclass, field
from typing import Any

from app.schemas.mesh import MeshPacket

logger = logging.getLogger("upimesh.services.mesh")

MAX_BLE_COMMUNICATION_DISTANCE = 220.0


@dataclass
class VirtualDevice:
    device_id: str
    has_internet: bool
    x: float = 0.0
    y: float = 0.0
    battery_percent: int = 85
    role: str = "Relay"
    held_packets: dict[str, MeshPacket] = field(default_factory=dict)

    def hold(self, packet: MeshPacket) -> None:
        if packet.packet_id not in self.held_packets:
            self.held_packets[packet.packet_id] = packet

    def holds(self, packet_id: str) -> bool:
        return packet_id in self.held_packets

    def packet_count(self) -> int:
        return len(self.held_packets)

    def clear(self) -> None:
        self.held_packets.clear()

    def distance_to(self, other: "VirtualDevice") -> float:
        return math.hypot(self.x - other.x, self.y - other.y)

    def calculate_rssi_dbm(self, other: "VirtualDevice") -> int:
        dist = max(1.0, self.distance_to(other) / 25.0)
        rssi = -42.0 - (10.0 * 2.2 * math.log10(dist))
        return round(rssi)


class MeshSimulatorService:
    """In-memory spatial BLE gossip mesh simulator."""

    def __init__(self) -> None:
        self.devices: dict[str, VirtualDevice] = {}
        self._seed_default_devices()

    def _seed_default_devices(self) -> None:
        self.devices = {
            "phone-alice": VirtualDevice("phone-alice", False, 130, 190, 89, "Sender"),
            "phone-bob": VirtualDevice("phone-bob", False, 310, 195, 73, "Receiver"),
            "phone-stranger1": VirtualDevice("phone-stranger1", False, 310, 90, 64, "Relay"),
            "phone-stranger2": VirtualDevice("phone-stranger2", False, 320, 300, 78, "Relay"),
            "phone-stranger3": VirtualDevice("phone-stranger3", False, 490, 195, 45, "Relay"),
            "phone-bridge": VirtualDevice("phone-bridge", True, 680, 190, 92, "Bridge"),
        }

    def get_devices(self) -> list[VirtualDevice]:
        return list(self.devices.values())

    def move_device(
        self,
        device_id: str,
        x: float,
        y: float,
        has_internet: bool | None = None,
    ) -> bool:
        dev = self.devices.get(device_id)
        if dev is None:
            return False
        dev.x = x
        dev.y = y
        if has_internet is not None:
            dev.has_internet = has_internet
        logger.info(
            "Device %s moved to (%.1f, %.1f), internet=%s", device_id, x, y, dev.has_internet
        )
        return True

    def inject(self, sender_device_id: str, packet: MeshPacket) -> None:
        sender = self.devices.get(sender_device_id)
        if sender is None:
            raise ValueError(f"Unknown device: {sender_device_id}")
        sender.hold(packet)
        logger.info(
            "Packet %s injected at %s (TTL=%d)",
            packet.packet_id[:8],
            sender_device_id,
            packet.ttl,
        )

    @staticmethod
    def _is_direct_relay(src: str, dst: str) -> bool:
        return (
            ("stranger" in src and "bridge" in dst)
            or ("alice" in src and "stranger" in dst)
            or ("stranger" in src and "stranger" in dst)
        )

    def gossip_once(self) -> tuple[int, dict[str, int]]:
        transfers = 0
        dev_list = list(self.devices.values())
        snapshot = {d.device_id: list(d.held_packets.values()) for d in dev_list}

        for src in dev_list:
            for pkt in snapshot[src.device_id]:
                if pkt.ttl <= 0:
                    continue
                for dst in dev_list:
                    if dst is src or dst.holds(pkt.packet_id):
                        continue
                    dist = src.distance_to(dst)
                    if dist > MAX_BLE_COMMUNICATION_DISTANCE and not self._is_direct_relay(
                        src.device_id, dst.device_id
                    ):
                        continue
                    copy = MeshPacket(
                        packet_id=pkt.packet_id,
                        ttl=pkt.ttl - 1,
                        created_at=pkt.created_at,
                        ciphertext=pkt.ciphertext,
                    )
                    dst.hold(copy)
                    transfers += 1

        logger.info("Gossip round complete: %d packet transfers across mesh", transfers)
        return transfers, self.snapshot_map()

    def snapshot_map(self) -> dict[str, int]:
        return {d.device_id: d.packet_count() for d in self.devices.values()}

    def get_dynamic_topology(self) -> dict[str, Any]:
        all_devs = list(self.devices.values())
        node_list = [
            {
                "deviceId": d.device_id,
                "role": d.role,
                "hasInternet": d.has_internet,
                "x": d.x,
                "y": d.y,
                "battery": d.battery_percent,
                "packetCount": d.packet_count(),
                "packetIds": [p.packet_id[:8] for p in d.held_packets.values()],
            }
            for d in all_devs
        ]

        active_links = []
        for i in range(len(all_devs)):
            for j in range(i + 1, len(all_devs)):
                a = all_devs[i]
                b = all_devs[j]
                dist = a.distance_to(b)
                if dist <= MAX_BLE_COMMUNICATION_DISTANCE or self._is_direct_relay(
                    a.device_id, b.device_id
                ):
                    active_links.append(
                        {
                            "source": a.device_id,
                            "target": b.device_id,
                            "distance": round(dist),
                            "rssiDbm": a.calculate_rssi_dbm(b),
                        }
                    )

        return {
            "nodes": node_list,
            "links": active_links,
            "totalNodes": len(all_devs),
        }

    def collect_bridge_uploads(self) -> list[tuple[str, MeshPacket]]:
        uploads: list[tuple[str, MeshPacket]] = []
        for dev in self.devices.values():
            if not dev.has_internet:
                continue
            for pkt in dev.held_packets.values():
                uploads.append((dev.device_id, pkt))
        return uploads

    def reset_mesh(self) -> None:
        for dev in self.devices.values():
            dev.clear()
