# 📡 UPI Offline Mesh — Decentralized Store-and-Forward Payment Network

[![CI Pipeline](https://github.com/pranshu-rajan/upi-offline-mesh/actions/workflows/ci.yml/badge.svg)](https://github.com/pranshu-rajan/upi-offline-mesh/actions)
[![Vercel Live Demo](https://img.shields.io/badge/Vercel-Live%20Dashboard-000000?logo=vercel&logoColor=white)](https://upi-offline-rho.vercel.app)
[![Render Backend API](https://img.shields.io/badge/Render-Live%20Backend-46E3B7?logo=render&logoColor=white)](https://upi-offline-mesh-rrm4.onrender.com/api/server-key)
[![Supabase Database](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20Realtime-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com)
![Python 3.11+](https://img.shields.io/badge/Python-3.11+-3776AB.svg)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg)
![SQLAlchemy Async](https://img.shields.io/badge/SQLAlchemy-2.0%20Async-red.svg)
![Next.js 16](https://img.shields.io/badge/Next.js-16%20App%20Router-black.svg)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5.x-blue.svg)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind%20CSS-v4-38bdf8.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

> **Decentralized offline UPI payments routed through an opportunistic Bluetooth Low Energy (BLE) store-and-forward mesh network, featuring hardware-grade ECDSA non-repudiation, zero-knowledge hybrid cryptography, monotonic double-spending defense, and dual-tier atomic settlement.**

---

### 🌐 Live Production Deployments
* **Interactive Web Dashboard (Vercel)**: [https://upi-offline-rho.vercel.app](https://upi-offline-rho.vercel.app)
* **Settlement Engine REST Core (Render)**: [https://upi-offline-mesh-rrm4.onrender.com](https://upi-offline-mesh-rrm4.onrender.com/api/server-key)
* **Realtime Database**: [Supabase PostgreSQL & Realtime WebSockets](./supabase/README.md) (with automated zero-config SQLite fallback for local development)

---

## 📑 Table of Contents
1. [The Real-World Problem & Existing Research](#-the-real-world-problem--existing-research)
2. [What This Project Solves & How (In Simple Terms)](#-what-this-project-solves--how-in-simple-terms)
3. [End-to-End System Architecture](#-end-to-end-system-architecture)
4. [Deep-Dive Cryptographic Protocol](#-deep-dive-cryptographic-protocol)
5. [Codebase Tour & Implementation Breakdown](#-codebase-tour--implementation-breakdown)
6. [Adversarial Security Attack Studio](#-adversarial-security-attack-studio)
7. [Local Quickstart & Docker Compose](#-local-quickstart--docker-compose)
8. [Automated Verification & Concurrency Tests](#-automated-verification--concurrency-tests)
9. [Production Deployment Guide (Vercel & Render)](#-production-deployment-guide-vercel--render)
10. [Honest Engineering Constraints & Future Roadmap](#-honest-engineering-constraints--future-roadmap)

---

## 🔬 The Real-World Problem & Existing Research

### The Problem: The "Connectivity Cliff" in Digital Payments
India's **Unified Payments Interface (UPI)** processes over 14 billion transactions monthly. However, traditional UPI operates on a strict **synchronous client-server architecture**: both the sender, receiver, and central bank must have active, low-latency internet connectivity at the instant of transaction.

When connectivity drops — in **underground basements, metro tunnels, flights, rural areas, disaster zones, or severe network congestion** — digital financial infrastructure collapses.

### Existing Research & Prior Art Comparison

| Payment Method / Prior Art | Transmission Medium | Internet Requirement | Vulnerability / Bottleneck |
|---|---|---|---|
| **Traditional UPI (GPay, PhonePe, Paytm)** | 4G/5G Cellular / Wi-Fi | **100% Online** for both parties | Instant transaction failure when cellular connectivity drops. |
| **NPCI UPI 123PAY (*99# USSD)** | GSM Telecom Voice/SMS | Requires cellular telecom signal | Fails in zero-signal basements, tunnels, flights, and disaster zones. |
| **Ultrasonic / Sound-Wave Pay (ToneTag)** | Acoustic audio pulses | Merchant POS must be online | High ambient noise failure rate; strictly point-to-point without multi-hop relay. |
| **Delay-Tolerant Networking (DTN / RFC 5050)** | Ad-hoc opportunistic hops | Deferred upload | Vulnerable to duplicate upload storms, rogue intermediary tampering, and offline double-spending without central coordination. |
| **UPI Offline Mesh (This Project)** | **Opportunistic BLE Gossip Mesh** | **0% Internet at transaction time** | **Solved**: Zero-knowledge hybrid cryptography, hardware ECDSA signatures, monotonic double-spending protection, and atomic dual-tier idempotency. |

---

## 💡 What This Project Solves & How (In Simple Terms)

### 1. The Zero-Connectivity Problem
* **The Challenge**: You are in an underground basement with no cell signal. You need to pay ₹500 to a friend. Neither of you has internet.
* **How It's Solved**: Your phone packages the payment into an encrypted packet and broadcasts it over Bluetooth Low Energy (BLE). The packet hops device-to-device through stranger phones (acting as "blind mules") via store-and-forward gossip. Eventually, when *any* stranger walks outside into 4G range, their phone silently and opportunistically uploads the packet to the central settlement bank.

### 2. The Untrusted Intermediary Problem
* **The Challenge**: A stranger's phone carries your financial payment. Can they read your balance, steal funds, or change the recipient?
* **How It's Solved**: **Zero-Knowledge Hybrid Encryption (RSA-2048 OAEP + AES-256-GCM)**. The packet is locked using the Central Bank's public key. To the stranger's phone, the packet is an opaque, unreadable blob of ciphertext. If a rogue node flips a single bit, the authenticated 128-bit Galois Authentication Tag fails at the bank, rejecting the packet instantly.

### 3. The Offline Double-Spending & Sequence Fork Problem
* **The Challenge**: Without an internet connection to verify your bank balance, what prevents Alice from paying ₹500 to Bob and simultaneously paying the same ₹500 to Carol while offline?
* **How It's Solved**: **Hardware-Backed Monotonic Sequence Counters & ECDSA Signatures**. Each device possesses an ECDSA P-256 keypair stored in hardware (Android StrongBox / Secure Enclave). Transactions carry a strictly monotonic counter ($seqNo = lastSeq + 1$). If Alice attempts an offline fork (signing two conflicting payments with the identical sequence number), the settlement engine settles the first and automatically rejects the second with `SEQUENCE_REPLAY_FORK`.

### 4. The Multi-Bridge Duplicate Storm
* **The Challenge**: Three pedestrians carry the same packet in their phone buffers. All three walk outside into the subway exit at the exact same millisecond and upload the packet simultaneously.
* **How It's Solved**: **Dual-Tier Atomic Idempotency**. The server computes `SHA-256(ciphertext)` *before* expensive decryption. An atomic in-memory compare-and-set (`putIfAbsent`, analogous to Redis `SETNX`) combined with a durable database audit ledger guarantees that exactly **one** thread succeeds and settles; concurrent deliveries are dropped as `DUPLICATE_DROPPED` with zero duplicate debits.

---

## 🏗 End-to-End System Architecture

```mermaid
flowchart TD
    subgraph OfflineZone["📵 Zone 1: Offline Underground Basement (Zero Internet)"]
        Alice["📱 Alice (Sender)\n• Signs payload with ECDSA P-256\n• Increments Monotonic Counter\n• Encrypts with RSA-2048 OAEP + AES-256 GCM"]
        Bob["📱 Bob (Receiver)\n• Stores verified local receipt"]
        Stranger1["📱 Stranger Relay #1"]
        Stranger2["📱 Stranger Relay #2"]
        
        Alice -->|"BLE Gossip (TTL=5)"| Bob
        Alice -->|"BLE Gossip (TTL=5)"| Stranger1
        Bob -->|"BLE Gossip (TTL=4)"| Stranger2
    end

    subgraph TransitZone["🚶 Zone 2: Stairwell Relay Conduit"]
        Stranger3["📱 Stranger Relay #3\n• Blind Mule / Zero Knowledge\n• Decrements TTL"]
        BridgeNode["📱 Bridge Phone (Walker)\n• Buffers encrypted packets"]
        
        Stranger1 -->|"BLE Hop (TTL=4)"| Stranger3
        Stranger2 -->|"BLE Hop (TTL=3)"| BridgeNode
        Stranger3 -->|"BLE Hop (TTL=3)"| BridgeNode
    end

    BridgeNode -->|"🚶 Walks outside & acquires 4G/5G"| InternetCloud(("🌐 4G Cellular / Internet"))

    subgraph CoreBackend["🏦 Unified Core & Edge Engine (Python / FastAPI — Port 8000)"]
        EdgeIngest["/api/edge/ingest & /api/edge/duplicate-storm-sim"]
        Ingest["/api/bridge/ingest"]
        HashStep["[1] SHA-256(ciphertext)"]
        DualIdempotency["[2] Dual-Tier Idempotency Gate\n• Fast In-Memory Cache\n• Atomic PostgreSQL ON CONFLICT DO NOTHING"]
        Decrypt["[3] Hybrid Crypto Decryption\nRSA-OAEP Unwrap + AES-GCM Auth Tag Verify"]
        Freshness["[4] Anti-Replay Freshness Check (signedAt < 24h)"]
        SigVerify["[5] Mandatory ECDSA Device Signature Check\nVerifies Sender Hardware Non-Repudiation"]
        SeqCheck["[6] Monotonic Counter / Double-Spend Gate\nseqNo > account.lastSequenceNumber"]
        Settlement["[7] Atomic Settlement Transaction\nRow-level FOR UPDATE Lock on Account Balance"]

        EdgeIngest --> Ingest
        Ingest --> HashStep
        HashStep --> DualIdempotency
        DualIdempotency -->|"First Claimer"| Decrypt
        DualIdempotency -->|"Duplicate Storm"| DupDrop["Drop with DUPLICATE_DROPPED"]
        Decrypt -->|"Tampered"| TamperDrop["Reject with INVALID"]
        Decrypt -->|"Valid"| Freshness
        Freshness --> SigVerify
        SigVerify -->|"Forged / Missing"| SigDrop["Reject with INVALID_DEVICE_SIGNATURE"]
        SigVerify -->|"Valid"| SeqCheck
        SeqCheck -->|"Sequence Fork"| ForkDrop["Reject with SEQUENCE_REPLAY_FORK"]
        SeqCheck -->|"Next Monotonic"| Settlement
    end

    subgraph DatabaseLayer["🗄️ Persistence & Realtime Layer (Supabase / PostgreSQL)"]
        SupabaseDB[("PostgreSQL Database\n• accounts (balances, version, pubkey, seq)\n• transactions (immutable ledger)\n• idempotency_records")]
        SupabaseRealtime["Supabase Realtime Engine\n(WAL CDC WebSockets)"]
        
        Settlement -->|"SQLAlchemy Async / asyncpg"| SupabaseDB
        SupabaseDB -->|"CDC Push"| SupabaseRealtime
    end

    subgraph FrontendApp["💻 2026 Interactive Web Dashboard (Next.js 16 / TypeScript / Tailwind)"]
        Canvas["Spatial Drag & Drop BLE Topology Canvas"]
        Dissector["Wireshark-Grade Cryptographic Byte Dissector"]
        PhoneSim["Photorealistic Client Phone Mockup"]
        AttackStudio["Adversarial Security Attack Studio 2.0"]
        BentoHUD["Kinetic Bento Grid 2.0 Telemetry"]
        AiAssistant["Groq AI Technical Copilot"]
    end

    InternetCloud --> Ingest
    InternetCloud -.-> EdgeIngest
    FrontendApp <-->|"REST API"| CoreBackend
    SupabaseRealtime -->|"Sub-second Push"| FrontendApp
```

---

## 🔐 Deep-Dive Cryptographic Protocol

Every offline transaction travels through a multi-layer cryptographic envelope before reaching the ledger:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       OFFLINE MESH PACKET WIRE ANATOMY                      │
├─────────────────────────────────────────────────────────────────────────────┤
│ 1. [0x0000 - 0x0100] RSA-2048 OAEP Wrapped Session Key (256 Bytes)          │
│    • Recipient: Central Settlement Server Public Key (KID: 0x2048_SERVER)   │
│    • Padding: OAEP with SHA-256 digest & MGF1ParameterSpec.SHA256          │
├─────────────────────────────────────────────────────────────────────────────┤
│ 2. [0x0101 - 0x010C] AES-GCM Initialization Vector (12 Bytes / 96-bit IV)   │
│    • Cryptographically Secure Random IV (CSPRNG)                           │
├─────────────────────────────────────────────────────────────────────────────┤
│ 3. [0x010D - END] Authenticated Ciphertext Payload                          │
│    • Encrypted with AES-256 in Galois/Counter Mode (GCM)                    │
│    • 128-bit Authentication Tag: Ensures complete tamper detection          │
│                                                                             │
│    DECRYPTED JSON INSTRUCTION CONTAINS:                                     │
│    {                                                                        │
│      "senderVpa": "alice@demo",                                             │
│      "receiverVpa": "bob@demo",                                             │
│      "amount": 500.00,                                                      │
│      "pinHash": "e3b0c44298fc...",                                          │
│      "nonce": "3fa85f64-5717-4562-b3fc-2c963f66afa6",                      │
│      "signedAt": 1730380800000,                                             │
│      "sequenceNumber": 4,                                                   │
│      "deviceSignature": "MEYCIQC...",                                       │
│      "devicePublicKey": "MFkwEwYHKoZIzj0CAQY..."                            │
│    }                                                                        │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 📂 Codebase Tour & Implementation Breakdown

```
UPI_Without_Internet/
├── backend/
│   ├── app/
│   │   ├── main.py                        # FastAPI entrypoint, CORS, timing middleware & lifespan
│   │   ├── config.py                      # Pydantic settings (DATABASE_URL, CORS, TTLs, keys)
│   │   ├── api/
│   │   │   ├── deps.py                    # FastAPI Depends() service providers
│   │   │   ├── core_routes.py             # Core REST endpoints (/api/*)
│   │   │   └── edge_routes.py             # Health, readiness & edge storm endpoints (/api/edge/*)
│   │   ├── crypto/
│   │   │   ├── device.py                  # ECDSA P-256 hardware signature sign & verify
│   │   │   ├── hybrid.py                  # RSA-2048 OAEP + AES-256-GCM & SHA-256 hashing
│   │   │   └── server_keys.py             # Persistent RSA-2048 server keypair management
│   │   ├── db/
│   │   │   ├── models.py                  # SQLAlchemy ORM: Account, Transaction, IdempotencyRecord
│   │   │   └── session.py                 # AsyncEngine (PostgreSQL asyncpg + WAL SQLite fallback)
│   │   ├── schemas/mesh.py                # Pydantic v2 camelCase wire DTOs
│   │   └── services/
│   │       ├── ingestion.py               # Pipeline: Hash -> Idempotency -> Decrypt -> ECDSA -> Settle
│   │       ├── demo.py                    # Seeds demo accounts & builds signed test packets
│   │       ├── idempotency.py             # Atomic DB ON CONFLICT + bounded memory cache
│   │       ├── mesh_simulator.py          # Spatial BLE gossip mesh & VirtualDevice nodes
│   │       └── settlement.py              # Async ACID ledger updates with anti-fork check
│   ├── tests/
│   │   └── test_settlement_and_crypto.py  # Pytest concurrency, crypto & API integration tests
│   ├── Dockerfile                         # Python 3.11-slim production container
│   ├── pyproject.toml                     # Ruff & Pytest configuration
│   ├── requirements.txt                   # Production runtime dependencies
│   └── requirements-dev.txt               # Dev/CI dependencies (Pytest, Ruff)
│
├── frontend/src/
│   ├── app/
│   │   ├── api/chat/route.ts              # Groq AI streaming endpoint
│   │   ├── globals.css                    # Glassmorphism 3.0, specular highlights & cyber radar styles
│   │   ├── layout.tsx                     # Self-contained layout with offline font resilience
│   │   └── page.tsx                       # Clean modular dashboard orchestrator
│   ├── hooks/
│   │   └── useMeshDashboard.ts            # State, polling, Supabase Realtime & protocol actions
│   ├── components/
│   │   ├── AttackStudio.tsx               # Adversarial Security Attack Studio 2.0 (MITM, Fork, Replay)
│   │   ├── CryptoSpecsModal.tsx           # Cryptographic specifications dialog
│   │   ├── DashboardHeader.tsx            # Navigation bar, theme/sound toggles & status pill
│   │   ├── EventStreamConsole.tsx         # Real-time terminal event log
│   │   ├── LedgerOverview.tsx             # Account balances & settled transaction ledger
│   │   ├── MeshAiChatbot.tsx              # Groq AI Technical Assistant with Markdown tables
│   │   ├── MeshTopologyCanvas.tsx         # Spatial 2D drag-and-drop physics canvas with pulse conduits
│   │   ├── MobileDeviceMockup.tsx         # Photorealistic client smartphone with keypad & QR modal
│   │   ├── PacketByteDissector.tsx        # Wireshark-grade cryptographic wire inspector & bit-flipper
│   │   ├── ProtocolControls.tsx           # BLE gossip, parallel bridge flush & reset controls
│   │   ├── SoundEffects.ts                # Native Web Audio synthesizer for tactile haptic feedback
│   │   └── TelemetryHud.tsx               # 4-card live banking telemetry Bento HUD
│   ├── lib/supabaseClient.ts              # Supabase client with auto-sanitizing URLs & Realtime
│   └── types/mesh.ts                      # Strict TypeScript domain interfaces
│
├── supabase/schema.sql                    # Production PostgreSQL schema, indexes, and Realtime rules
├── CONTRIBUTING.md                        # Developer workflow & PR quality gates
├── SECURITY.md                            # Security disclosure policy & cryptographic guarantees
└── docker-compose.yml                     # 1-click full-stack container orchestration
```

---

## 🎯 Adversarial Security Attack Studio

The web dashboard features an interactive **Security Attack Studio 2.0** allowing developers to stress-test cryptographic and concurrency guarantees:

```
┌──────────────────────────────────────┬──────────────────────────────────┬─────────────────────────────┐
│ Attack Vector                        │ Adversarial Action               │ How the Engine Neutralizes  │
├──────────────────────────────────────┼──────────────────────────────────┼─────────────────────────────┤
│ 1. Man-in-the-Middle Bit-Flip        │ Rogue relay corrupts byte in     │ Rejected as INVALID due to  │
│                                      │ ciphertext to alter amount.      │ AES-GCM auth tag mismatch.  │
├──────────────────────────────────────┼──────────────────────────────────┼─────────────────────────────┤
│ 2. Offline Double-Spend Fork         │ Alice signs two conflicting      │ Monotonic counter check:    │
│                                      │ payments with the same seqNo.    │ 1st settles; 2nd rejected.  │
├──────────────────────────────────────┼──────────────────────────────────┼─────────────────────────────┤
│ 3. Forged Device Signature           │ Rogue node crafts instruction    │ ECDSA P-256 verification    │
│                                      │ without sender's private key.    │ fails against account key.  │
├──────────────────────────────────────┼──────────────────────────────────┼─────────────────────────────┤
│ 4. 5-Bridge Concurrent Duplicate Storm│ 5 bridges upload same packet at  │ Atomic putIfAbsent claims   │
│                                      │ the exact same millisecond.      │ hash; 4 duplicates dropped. │
└──────────────────────────────────────┴──────────────────────────────────┴─────────────────────────────┘
```

---

## 🚀 Local Quickstart & Docker Compose

### Option A: 1-Click Full-Stack Docker Compose (Recommended)

Run the entire ecosystem (FastAPI core & edge backend + Next.js frontend) with one command:

```bash
docker compose up --build
```

* **Interactive Web Dashboard**: [http://localhost:3000](http://localhost:3000)
* **FastAPI Core & Edge API (Swagger UI)**: [http://localhost:8000/docs](http://localhost:8000/docs)

---

### Option B: Run Locally Without Docker

#### 1. Start the Unified Core & Edge Backend (Python 3.11+)
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
Settlement & edge API starts on `http://localhost:8000`.

#### 2. Start the Modern Next.js Frontend (Node 18+)
```bash
cd frontend
npm install
npm run dev
```
Dashboard starts on `http://localhost:3000`.

---

## 🧪 Automated Verification & Concurrency Tests

Run the comprehensive concurrency and cryptographic verification test suite:

```bash
cd backend
pytest -v
```

### Automated Assertions Tested:
1. **`test_single_packet_delivered_by_three_bridges_settles_exactly_once`**: 3 concurrent async bridge uploads deliver the identical packet simultaneously. Asserts exactly 1 `SETTLED`, exactly 2 `DUPLICATE_DROPPED`, and balance debited exactly once.
2. **`test_tampered_ciphertext_is_rejected`**: Flips a single character in the AES-GCM ciphertext and asserts rejection as `INVALID` (`decryption_failed`).
3. **`test_offline_double_spend_sequence_fork_is_rejected`**: Signs two conflicting payments with the identical monotonic sequence number. Asserts the second attempt is rejected by the ledger.
4. **`test_forged_device_signature_is_rejected`**: Injects an invalid ECDSA P-256 signature and asserts rejection as `invalid_device_signature`.
5. **`test_missing_device_signature_is_rejected`**: Verifies that unsigned instructions are rejected as `invalid_device_signature`.
6. **`test_encrypt_decrypt_round_trip`**: Validates the full RSA-2048 OAEP + AES-256-GCM hybrid encryption roundtrip.
7. **`test_end_to_end_api_and_edge_storm`**: Exercises the full HTTP flow including `/api/demo/send`, `/api/mesh/gossip`, `/api/mesh/flush`, and `/api/edge/duplicate-storm-sim`.

---

## ☁️ Production Deployment Guide (Vercel & Render)

### 1. Deploying Frontend to Vercel
1. Push this repository to your GitHub account.
2. Import the project in [Vercel](https://vercel.com) and set the **Root Directory** to `frontend`.
3. Configure the following Environment Variables in Vercel:
   * `NEXT_PUBLIC_API_URL`: `https://upi-offline-mesh-rrm4.onrender.com/api` (or your Render URL)
   * `NEXT_PUBLIC_SUPABASE_URL`: `https://<your-project-ref>.supabase.co`
   * `NEXT_PUBLIC_SUPABASE_ANON_KEY`: `<your-supabase-anon-key>`
   * `GROQ_API_KEY`: *(Optional)* For the live AI Technical Assistant
4. Deploy!

### 2. Deploying Backend to Render
1. In [Render](https://render.com), create a new **Web Service** connected to your repository.
2. Set **Root Directory** to `backend` and Runtime to **Docker** (using `backend/Dockerfile`), or native Python with start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
3. Configure Environment Variables in Render:
   * `PORT`: `8000`
   * `DATABASE_URL`: `postgresql://postgres:<your-supabase-password>@db.<your-project-ref>.supabase.co:5432/postgres?sslmode=require`
4. Expose port `8000`.
*(Note: If no database credentials are supplied, the backend seamlessly falls back to local SQLite mode.)*

---

## ⚖️ Honest Engineering Constraints & Future Roadmap

This codebase is a high-assurance demonstration of **mesh-routed deferred settlement**. In real-world commercial production, the following constraints apply:

1. **Deferred Settlement vs Instant Merchant Delivery**: In pure store-and-forward, the merchant does not receive confirmation until a bridge reaches 4G. To mitigate merchant risk, the protocol supports **Offline Pre-Authorized Balance Proofs** (similar to UPI Lite Offline or CBDC smart cards), restricting maximum offline transfers to pre-funded limits (default ₹5,000.00).
2. **OS Bluetooth Throttling**: Modern iOS and Android operating systems restrict background BLE advertising and scanning to conserve battery. In a commercial mobile deployment, this requires native foreground services or integration with Google Nearby Connections API.
3. **Hardware Keystore Integration**: In this full-stack simulator, client ECDSA keypairs are simulated in memory; in a native mobile application, they bind directly to the Android KeyStore (`KeyProperties.PURPOSE_SIGN`) with biometric authentication.

---

## 📄 License

This project is open-source software licensed under the [MIT License](LICENSE).
