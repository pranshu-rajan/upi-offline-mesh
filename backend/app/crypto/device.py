"""Hardware-grade ECDSA secp256r1 (P-256) device signing and verification."""

import base64
import logging
from decimal import ROUND_HALF_UP, Decimal

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec

from app.schemas.mesh import PaymentInstruction

logger = logging.getLogger("upimesh.crypto.device")


class DeviceCryptoService:
    """ECDSA P-256 (SHA256withECDSA) signing & verification matching Java JCA format."""

    @staticmethod
    def generate_device_keypair() -> tuple[ec.EllipticCurvePrivateKey, ec.EllipticCurvePublicKey]:
        priv = ec.generate_private_key(ec.SECP256R1())
        return priv, priv.public_key()

    @staticmethod
    def build_canonical_payload(
        sender_vpa: str | None,
        receiver_vpa: str | None,
        amount: Decimal | None,
        sequence_number: int | None,
        nonce: str | None,
        signed_at: int | None,
    ) -> str:
        s = (sender_vpa or "").strip()
        r = (receiver_vpa or "").strip()
        amt = (
            Decimal("0.00")
            if amount is None
            else Decimal(str(amount)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        )
        seq = 0 if sequence_number is None else sequence_number
        n = (nonce or "").strip()
        ts = 0 if signed_at is None else signed_at
        return f"{s}:{r}:{amt}:{seq}:{n}:{ts}"

    @staticmethod
    def sign(canonical_payload: str, private_key: ec.EllipticCurvePrivateKey) -> str:
        sig_bytes = private_key.sign(
            canonical_payload.encode("utf-8"),
            ec.ECDSA(hashes.SHA256()),
        )
        return base64.b64encode(sig_bytes).decode("ascii")

    @staticmethod
    def verify(
        canonical_payload: str,
        signature_base64: str,
        public_key: ec.EllipticCurvePublicKey,
    ) -> bool:
        try:
            sig_bytes = base64.b64decode(signature_base64, validate=True)
            public_key.verify(
                sig_bytes,
                canonical_payload.encode("utf-8"),
                ec.ECDSA(hashes.SHA256()),
            )
            return True
        except Exception as exc:
            logger.warning("ECDSA verification failed: %s", exc)
            return False

    def verify_instruction(
        self,
        instruction: PaymentInstruction | None,
        registered_public_key_b64: str | None,
    ) -> bool:
        if (
            instruction is None
            or not instruction.device_signature
            or not instruction.device_signature.strip()
        ):
            return False

        key_to_use = (
            registered_public_key_b64
            if registered_public_key_b64 and registered_public_key_b64.strip()
            else instruction.device_public_key
        )
        if not key_to_use or not key_to_use.strip():
            logger.warning(
                "No public key available to verify signature for %s", instruction.sender_vpa
            )
            return False

        try:
            pub_key = self.decode_public_key(key_to_use)
            canonical = self.build_canonical_payload(
                instruction.sender_vpa,
                instruction.receiver_vpa,
                instruction.amount,
                instruction.sequence_number,
                instruction.nonce,
                instruction.signed_at,
            )
            return self.verify(canonical, instruction.device_signature, pub_key)
        except Exception as exc:
            logger.error("Error verifying instruction signature: %s", exc)
            return False

    @staticmethod
    def decode_public_key(pub_b64: str) -> ec.EllipticCurvePublicKey:
        der = base64.b64decode(pub_b64)
        key = serialization.load_der_public_key(der)
        if not isinstance(key, ec.EllipticCurvePublicKey):
            raise TypeError("Key is not an EC public key")
        return key

    @staticmethod
    def decode_private_key(priv_b64: str) -> ec.EllipticCurvePrivateKey:
        der = base64.b64decode(priv_b64)
        key = serialization.load_der_private_key(der, password=None)
        if not isinstance(key, ec.EllipticCurvePrivateKey):
            raise TypeError("Key is not an EC private key")
        return key

    @staticmethod
    def encode_public_key(pub_key: ec.EllipticCurvePublicKey) -> str:
        der = pub_key.public_bytes(
            encoding=serialization.Encoding.DER,
            format=serialization.PublicFormat.SubjectPublicKeyInfo,
        )
        return base64.b64encode(der).decode("ascii")

    @staticmethod
    def encode_private_key(priv_key: ec.EllipticCurvePrivateKey) -> str:
        der = priv_key.private_bytes(
            encoding=serialization.Encoding.DER,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption(),
        )
        return base64.b64encode(der).decode("ascii")
