"""Hybrid RSA-2048 OAEP-SHA256 + AES-256-GCM encryption & SHA-256 hashing."""

import base64
import hashlib
import json
import os

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.crypto.server_keys import ServerKeyHolder
from app.schemas.mesh import PaymentInstruction

RSA_ENCRYPTED_KEY_BYTES = 256  # 2048-bit RSA
GCM_IV_BYTES = 12
GCM_TAG_BYTES = 16
AES_KEY_BYTES = 32  # 256-bit AES


class HybridCryptoService:
    """
    Wire format (after Base64 decoding):
      [ 256 bytes RSA-OAEP(SHA-256) wrapped AES key ]
      [  12 bytes AES-GCM IV ]
      [  ciphertext + 16-byte GCM authentication tag ]
    """

    def __init__(self, server_keys: ServerKeyHolder):
        self.server_keys = server_keys

    def encrypt(
        self,
        instruction: PaymentInstruction,
        server_public_key: rsa.RSAPublicKey | None = None,
    ) -> str:
        pub = server_public_key or self.server_keys.public_key
        if pub is None:
            raise RuntimeError("Server public key is not initialized")

        payload_dict = instruction.model_dump(by_alias=True, mode="json")
        plaintext = json.dumps(payload_dict, separators=(",", ":")).encode("utf-8")

        # 1. One-time 256-bit AES session key
        aes_key = os.urandom(AES_KEY_BYTES)

        # 2. AES-256-GCM encrypt payload (appends 16-byte tag automatically)
        iv = os.urandom(GCM_IV_BYTES)
        aes_ciphertext = AESGCM(aes_key).encrypt(iv, plaintext, None)

        # 3. RSA-2048 OAEP-SHA256 wrap of AES key
        encrypted_aes_key = pub.encrypt(
            aes_key,
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None,
            ),
        )

        packed = encrypted_aes_key + iv + aes_ciphertext
        return base64.b64encode(packed).decode("ascii")

    def decrypt(self, base64_ciphertext: str) -> PaymentInstruction:
        if self.server_keys.private_key is None:
            raise RuntimeError("Server private key is not initialized")

        raw = base64.b64decode(base64_ciphertext, validate=True)
        min_len = RSA_ENCRYPTED_KEY_BYTES + GCM_IV_BYTES + GCM_TAG_BYTES
        if len(raw) < min_len:
            raise ValueError("Ciphertext too short")

        encrypted_aes_key = raw[:RSA_ENCRYPTED_KEY_BYTES]
        iv = raw[RSA_ENCRYPTED_KEY_BYTES : RSA_ENCRYPTED_KEY_BYTES + GCM_IV_BYTES]
        aes_ciphertext = raw[RSA_ENCRYPTED_KEY_BYTES + GCM_IV_BYTES :]

        # 1. RSA-OAEP unwrap AES key
        aes_key = self.server_keys.private_key.decrypt(
            encrypted_aes_key,
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None,
            ),
        )

        # 2. AES-256-GCM decrypt + tag verification
        plaintext = AESGCM(aes_key).decrypt(iv, aes_ciphertext, None)
        data = json.loads(plaintext.decode("utf-8"))
        return PaymentInstruction.model_validate(data)

    @staticmethod
    def hash_ciphertext(base64_ciphertext: str) -> str:
        return hashlib.sha256(base64_ciphertext.encode("utf-8")).hexdigest()
