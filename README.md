# TenderScope AI (v2.0)

> *Every opportunity. One intelligent workspace.*

Enterprise-grade Indian Government Tender Intelligence Platform that aggregates, normalises, analyses, and tracks verified public procurement opportunities across India.

---

## Highlights & Production Engineering Capabilities

- **Zero-Fabrication Multi-Source Ingestion**:
  - **Live Automated REST API**: World Bank India Public Procurement (`v2/procnotices`, `project_ctry_code=IN`) indexing central & state government tenders with full notice text, deadlines, and contacts.
  - **Verified Portal Snapshot**: 42 active Consultancy/DPR/PMC tenders retrieved directly from `tntenders.gov.in` on **31 December 2026**.
  - **Human-in-the-Loop Portal Export Importer**: Upload CSV, Excel (`.xlsx`), or JSON exports from CAPTCHA-gated portals (`tntenders.gov.in`, CPPP, GeM, State NIC) through the exact same SHA-256 deduplication pipeline.
  - **Scheduled Background Sync**: Built-in **APScheduler** runs live ingestion automatically every 6 hours and evaluates alert rules on every sync.
  - **Strict Compliance Registry**: Explicitly honours `robots.txt` (`IREPS: Disallow: /`), CAPTCHA controls, and bot-protection boundaries across all 8 Indian government portal families.
- **NIT / RFP PDF Intelligence with Page Citations**:
  - Upload any official NIT/RFP `.pdf` inside a tender's detail drawer.
  - Automatically parses pages (`pypdf` + optional **Google Gemini**) to extract *Estimated Value, EMD, Tender Fee, MSME/Startup Exemptions, Eligibility Clauses, and Required Documents* with `[Page N]` citations — and enriches the persisted tender record with verified INR financials.
- **Pure SQL Analytics Engine**:
  - Dashboard KPIs, 30-day publication series, facets, deadline buckets, and state/sector/organisation charts run via pure SQL `GROUP BY`, `DISTINCT`, `CASE`, and aggregates — zero full-table Python memory scans.
- **SQL Tool-Calling AI Assistant**:
  - Natural-language Q&A & side-by-side tender comparison backed by live SQL tool execution (`search_tenders_sql`, `compare_tenders`, `get_tender_analysis`) with full tool-call transparency and zero-hallucination guardrails.
- **Multi-User JWT Workspace & Alert Inbox**:
  - Register / Sign In with `scrypt` + JWT authentication (plus seamless Demo Analyst session) for strict per-user isolation of Saved Tenders, Personal Lists, Bid Pipeline, Alert Rules, Alert Notification Inbox, and Business Profile.
- **Enterprise Frontend Craft**:
  - React 18 + TypeScript + Vite + Tailwind CSS v4 + Recharts + `react-router-dom` URL-synced filters & deep links (`/tenders/:id`), **`⌘K` Global Command Palette**, route-level lazy code splitting, Dark Mode, CSV & styled Excel exports.
- **DevOps, Migrations & Testing**:
  - `pytest` automated test suite (deduplication, INR `NULL` vs `₹0`, PDF extraction, CSV importer, JWT multi-tenant isolation, SQL analytics, AI tool-calling, exports).
  - Alembic migrations config, `docker-compose.yml` (PostgreSQL 16 + FastAPI + React/Nginx), and GitHub Actions CI (`.github/workflows/ci.yml`).

---

## Quick Start

### Option A: One-Command Docker Compose (PostgreSQL + FastAPI + Nginx)
```bash
docker compose up --build
# App: http://localhost:8080 | API Docs: http://localhost:8000/docs
```

### Option B: Local Development
```bash
# 1. Backend (FastAPI — Port 8000)
cd backend
uv venv --python 3.11 .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# 2. Frontend (Vite — Port 5173)
cd frontend
npm install
npm run dev
```

### Run Automated Test Suite
```bash
cd backend && .venv/bin/pytest -v
cd frontend && npm run build
```
