# Contributing to UPI Offline Mesh

Thank you for contributing to **UPI Offline Mesh**!

## Development Setup

### Prerequisites
- **Python**: 3.11+
- **Node.js**: 20+
- **PostgreSQL / Supabase** *(optional — local dev falls back cleanly to SQLite)*

### 1. Backend (`backend/`)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Frontend (`frontend/`)
```bash
cd frontend
npm ci
npm run dev
```

## Quality Gates Before Opening a PR

All pull requests must pass the CI checks in [ci.yml](./.github/workflows/ci.yml):

1. **Backend**:
   ```bash
   cd backend
   ruff check .
   python -m compileall -q app tests
   pytest -v
   ```
2. **Frontend**:
   ```bash
   cd frontend
   npm run lint -- --max-warnings=0
   npx tsc --noEmit
   npm run build
   ```

## Coding Conventions
- **Python**: Strict type hints, Pydantic v2 models, `Decimal` for all currency calculations (never `float`), Ruff formatting (`line-length = 100`).
- **TypeScript / React**: Strict mode, zero ESLint warnings, modular components/hooks (`page.tsx` stays an orchestrator).
- **Secrets**: Never commit `.env`, `.env.local`, `.server_keystore.properties`, `.demo_device_keystore.json`, or `*.db` files.
