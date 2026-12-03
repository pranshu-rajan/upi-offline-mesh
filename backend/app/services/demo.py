"""Demo account seeding and simulated sender device packet creation."""

import hashlib
import json
import logging
import time
import uuid
from decimal import Decimal
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric import ec
from sqlalchemy import select

from app.config import Settings
from app.crypto.device import DeviceCryptoService
from app.crypto.hybrid import HybridCryptoService
from app.crypto.server_keys import ServerKeyHolder
from app.db.models import Account
from app.db.session import DatabaseManager
from app.schemas.mesh import MeshPacket, PaymentInstruction

logger = logging.getLogger("upimesh.services.demo")

DEMO_ACCOUNTS = [
    ("alice@demo", "Alice", Decimal("5000.00")),
    ("bob@demo", "Bob", Decimal("1000.00")),
    ("carol@demo", "Carol", Decimal("2500.00")),
    ("dave@demo", "Dave", Decimal("500.00")),
]


class DemoService:
    """Seeds demo accounts and builds signed + encrypted MeshPackets for simulation."""

    def __init__(
        self,
        settings: Settings,
        db: DatabaseManager,
        crypto: HybridCryptoService,
        device_crypto: DeviceCryptoService,
        server_keys: ServerKeyHolder,
    ):
        self.settings = settings
        self.db = db
        self.crypto = crypto
        self.device_crypto = device_crypto
        self.server_keys = server_keys
        self._device_keys: dict[
            str, tuple[ec.EllipticCurvePrivateKey, ec.EllipticCurvePublicKey]
        ] = {}

    def _load_or_init_keystore(self) -> dict[str, dict[str, str]]:
        ks_path = Path(self.settings.demo_device_keystore_path)
        if ks_path.exists():
            try:
                return json.loads(ks_path.read_text(encoding="utf-8"))
            except Exception as exc:
                logger.warning("Could not read demo device keystore (%s), recreating.", exc)
        return {}

    def _save_keystore(self, data: dict[str, dict[str, str]]) -> None:
        ks_path = Path(self.settings.demo_device_keystore_path)
        try:
            ks_path.write_text(json.dumps(data, indent=2), encoding="utf-8")
        except Exception as exc:
            logger.warning("Could not persist demo device keystore (%s).", exc)

    def _get_or_create_device_key(
        self, vpa: str, persisted: dict[str, dict[str, str]] | None = None
    ) -> tuple[ec.EllipticCurvePrivateKey, ec.EllipticCurvePublicKey, bool]:
        if vpa in self._device_keys:
            priv, pub = self._device_keys[vpa]
            return priv, pub, False

        store = persisted if persisted is not None else self._load_or_init_keystore()
        if vpa in store and "private" in store[vpa] and "public" in store[vpa]:
            try:
                priv = self.device_crypto.decode_private_key(store[vpa]["private"])
                pub = self.device_crypto.decode_public_key(store[vpa]["public"])
                self._device_keys[vpa] = (priv, pub)
                return priv, pub, False
            except Exception as exc:
                logger.warning("Invalid cached key for %s (%s), regenerating.", vpa, exc)

        priv, pub = self.device_crypto.generate_device_keypair()
        self._device_keys[vpa] = (priv, pub)
        store[vpa] = {
            "private": self.device_crypto.encode_private_key(priv),
            "public": self.device_crypto.encode_public_key(pub),
        }
        self._save_keystore(store)
        return priv, pub, True

    async def seed_accounts(self) -> None:
        if self.db.session_factory is None:
            return

        persisted_store = self._load_or_init_keystore()
        async with self.db.session_factory() as session:
            async with session.begin():
                for vpa, holder_name, balance in DEMO_ACCOUNTS:
                    _, pub_key, newly_generated = self._get_or_create_device_key(
                        vpa, persisted_store
                    )
                    pub_b64 = self.device_crypto.encode_public_key(pub_key)

                    res = await session.execute(select(Account).where(Account.vpa == vpa))
                    account = res.scalar_one_or_none()
                    if account is None:
                        session.add(
                            Account(
                                vpa=vpa,
                                holder_name=holder_name,
                                balance=balance,
                                version=0,
                                device_public_key=pub_b64,
                                last_sequence_number=0,
                                offline_limit=Decimal("5000.00"),
                            )
                        )
                    else:
                        if not account.device_public_key or newly_generated:
                            account.device_public_key = pub_b64
                        if account.last_sequence_number is None:
                            account.last_sequence_number = 0
                        if account.offline_limit is None:
                            account.offline_limit = Decimal("5000.00")

        logger.info("Initialized demo accounts with persistent ECDSA device security keys")

    async def create_packet(
        self,
        sender_vpa: str,
        receiver_vpa: str,
        amount: Decimal,
        pin: str,
        ttl: int = 5,
    ) -> MeshPacket:
        return await self.create_custom_packet(
            sender_vpa=sender_vpa,
            receiver_vpa=receiver_vpa,
            amount=amount,
            pin=pin,
            ttl=ttl,
            custom_seq_no=None,
            custom_signature=None,
        )

    async def create_custom_packet(
        self,
        sender_vpa: str,
        receiver_vpa: str,
        amount: Decimal,
        pin: str,
        ttl: int = 5,
        custom_seq_no: int | None = None,
        custom_signature: str | None = None,
    ) -> MeshPacket:
        next_seq = custom_seq_no
        if next_seq is None:
            last_seq = 0
            if self.db.session_factory is not None:
                async with self.db.session_factory() as session:
                    res = await session.execute(
                        select(Account.last_sequence_number).where(Account.vpa == sender_vpa)
                    )
                    val = res.scalar_one_or_none()
                    if val is not None:
                        last_seq = val
            next_seq = last_seq + 1

        nonce = str(uuid.uuid4())
        signed_at = int(time.time() * 1000)

        priv_key, pub_key, _ = self._get_or_create_device_key(sender_vpa)
        pub_b64 = self.device_crypto.encode_public_key(pub_key)

        if custom_signature is not None:
            signature = custom_signature
        else:
            canonical = self.device_crypto.build_canonical_payload(
                sender_vpa, receiver_vpa, amount, next_seq, nonce, signed_at
            )
            signature = self.device_crypto.sign(canonical, priv_key)

        pin_hash = hashlib.sha256(pin.encode("utf-8")).hexdigest()
        instruction = PaymentInstruction(
            sender_vpa=sender_vpa,
            receiver_vpa=receiver_vpa,
            amount=amount,
            pin_hash=pin_hash,
            nonce=nonce,
            signed_at=signed_at,
            sequence_number=next_seq,
            device_signature=signature,
            device_public_key=pub_b64,
        )

        ciphertext = self.crypto.encrypt(instruction, self.server_keys.public_key)
        return MeshPacket(
            packet_id=str(uuid.uuid4()),
            ttl=ttl,
            created_at=signed_at,
            ciphertext=ciphertext,
        )
