"""Persistent RSA-2048 server keypair management (100% compatible with Java keystore format)."""

import base64
import logging
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

from app.config import Settings

logger = logging.getLogger("upimesh.crypto.server_keys")


class ServerKeyHolder:
    """Loads or generates and persists the server's RSA-2048 keypair."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.private_key: rsa.RSAPrivateKey | None = None
        self.public_key: rsa.RSAPublicKey | None = None

    def init(self) -> None:
        # 1. Try environment configuration
        if (
            self.settings.server_private_key
            and self.settings.server_private_key.strip()
            and self.settings.server_public_key
            and self.settings.server_public_key.strip()
        ):
            try:
                self._load_from_base64(
                    self.settings.server_public_key.strip(),
                    self.settings.server_private_key.strip(),
                )
                logger.info(
                    "Server RSA keypair loaded from environment. Fingerprint: %s...",
                    self.get_public_key_base64()[:32],
                )
                return
            except Exception as exc:
                logger.warning(
                    "Failed to parse configured RSA keys (%s). Falling back to keystore file.",
                    exc,
                )

        # 2. Try loading from .server_keystore.properties (Java Properties compatible)
        key_path = Path(self.settings.server_keystore_path)
        if key_path.exists() and key_path.is_file():
            try:
                props = self._parse_properties(key_path.read_text(encoding="utf-8"))
                pub_b64 = props.get("server.public.key")
                priv_b64 = props.get("server.private.key")
                if pub_b64 and priv_b64:
                    self._load_from_base64(pub_b64, priv_b64)
                    logger.info(
                        "Server RSA keypair loaded from %s. Fingerprint: %s...",
                        key_path,
                        self.get_public_key_base64()[:32],
                    )
                    return
            except Exception as exc:
                logger.warning(
                    "Could not read %s (%s). Generating fresh RSA keypair.", key_path, exc
                )

        # 3. Generate fresh RSA-2048 keypair and persist in Java-compatible properties format
        self.private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        self.public_key = self.private_key.public_key()

        try:
            pub_b64 = self.get_public_key_base64()
            priv_b64 = self.get_private_key_base64()
            content = (
                "# UPI Offline Mesh - Auto-generated Persistent Server Keypair\n"
                f"server.public.key={pub_b64}\n"
                f"server.private.key={priv_b64}\n"
            )
            key_path.write_text(content, encoding="utf-8")
            logger.info(
                "Generated new 2048-bit RSA keypair and persisted to %s. Fingerprint: %s...",
                key_path,
                pub_b64[:32],
            )
        except Exception as exc:
            logger.warning("Could not persist generated keypair (%s).", exc)

    @staticmethod
    def _parse_properties(raw: str) -> dict[str, str]:
        props: dict[str, str] = {}
        for line in raw.splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or stripped.startswith("!"):
                continue
            if "=" in stripped:
                key, value = stripped.split("=", 1)
                # Java Properties.store escapes ':' or '=' with backslashes if present
                props[key.strip()] = value.strip().replace("\\=", "=").replace("\\:", ":")
        return props

    def _load_from_base64(self, pub_b64: str, priv_b64: str) -> None:
        pub_der = base64.b64decode(pub_b64)
        priv_der = base64.b64decode(priv_b64)
        pub = serialization.load_der_public_key(pub_der)
        priv = serialization.load_der_private_key(priv_der, password=None)
        if not isinstance(pub, rsa.RSAPublicKey) or not isinstance(priv, rsa.RSAPrivateKey):
            raise TypeError("Loaded keys are not RSA keys")
        self.public_key = pub
        self.private_key = priv

    def get_public_key_base64(self) -> str:
        assert self.public_key is not None
        der = self.public_key.public_bytes(
            encoding=serialization.Encoding.DER,
            format=serialization.PublicFormat.SubjectPublicKeyInfo,
        )
        return base64.b64encode(der).decode("ascii")

    def get_private_key_base64(self) -> str:
        assert self.private_key is not None
        der = self.private_key.private_bytes(
            encoding=serialization.Encoding.DER,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption(),
        )
        return base64.b64encode(der).decode("ascii")
