# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| `2.x` (Python FastAPI + Next.js) | Yes |
| `1.x` (Legacy Java Spring Boot) | End-of-life (migrated to `2.x`) |

## Reporting a Vulnerability

Please **do not** open public GitHub issues for security vulnerabilities involving cryptographic verification, idempotency bypasses, double-spend edge cases, or credential leaks.

Instead, report vulnerabilities privately via GitHub Security Advisories (**Security** → **Advisories** → **New draft security advisory**) with:
- A clear description of the vulnerability and affected component (`backend/app/crypto`, `backend/app/services/ingestion.py`, `frontend`, etc.)
- Minimal reproduction steps or failing test case
- Potential impact assessment

## Cryptographic & Ledger Guarantees
- Hybrid payloads use **RSA-2048 OAEP (SHA-256)** + **AES-256-GCM** (128-bit tag).
- Device non-repudiation enforces **ECDSA P-256 (`secp256r1`)** verification on every ingested packet.
- Ledger settlement executes inside ACID transactions with monotonic sequence number validation and atomic PostgreSQL `ON CONFLICT DO NOTHING` deduplication.
