# Clrbid — Indian Government Procurement Intelligence

> *Every verified opportunity. One institutional workspace.*

**Clrbid** is a production-grade full-stack AI platform that aggregates, normalises, analyses, and tracks verified Indian government tenders across official procurement portals — designed with a bespoke **Warm Stone & Sovereign Pine** architectural ledger aesthetic.

---

## Core Architecture & Features

- **Architectural Ledger Command Centre (`/`)**: Hairline-divided institutional KPI ledger, Priority Closing Radar with live deadline urgency bars, 30-day publication velocity chart, state/sector ledgers, and an official portal compliance matrix.
- **URL-Synced Research Workbench (`/explore`)**: Debounced full-text search, multi-facet filtering (State, District, Sector, Category, Status, Source Portal, Agency, Date Presets anchored to **31 Dec 2026**), sorting, pagination, and multi-select **CSV / Excel (`.xlsx`)** export.
- **Dedicated Tender Intelligence Dossier (`/tenders/:id`)**: Full-page two-column dossier with 2×3 specification matrix, grounded AI executive brief, **Official NIT / RFP PDF Extractor** (parses uploaded PDFs with `[Page N]` citations and enriches verified INR financials), sticky **Explainable Fitment Score (0–100)**, interactive readiness checklist, and live pipeline tracker.
- **Dedicated AI Copilot Workspace (`/copilot`)**: Full-page conversational procurement research workspace powered by **SQL Tool-Calling** (`search_tenders_sql`, `compare_tenders`, `get_tender_analysis`) with visible query traces and strict zero-hallucination guardrails.
- **Kanban Bid Pipeline (`/workspace`)**: Multi-stage opportunity board (`Saved` → `Reviewing` → `Preparing Bid` → `Submitted` → `Won`) with one-click stage advancement, Ledger view toggle, custom lists, notes, reminders, and export.
- **Split-Pane Alert Inbox (`/alerts`)**: Live unread notification feed evaluated automatically on every sync/import alongside configurable keyword/state/sector watchlists.
- **Pure SQL Analytics Studio (`/analytics`)**: Six interactive Recharts visualisations computed exclusively via SQL `GROUP BY` and `CASE` bucketing.
- **Operations Console (`/settings`)**: Official portal compliance registry (honouring `robots.txt` on IREPS and CAPTCHA gates on CPPP/GeM/tntenders), **Human-in-the-Loop CSV/Excel/JSON Portal Export Importer**, **APScheduler 6-hour background sync**, Business Profile editor, and Sync Audit Log.
- **Multi-User JWT Isolation & `⌘K` Command Palette**: `scrypt` + JWT authentication with isolated per-user workspaces, global `⌘K` quick-jump search, Dark Mode, and route-level lazy code splitting (`54 kB` entry chunk).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Recharts, Lucide |
| **Backend** | Python 3.11, FastAPI, SQLAlchemy 2.0, Pydantic v2, APScheduler, PyJWT, pypdf, openpyxl |
| **Database** | PostgreSQL / Supabase (production) or SQLite (zero-config local/demo) + Alembic |
| **AI Layer** | Grounded SQL Tool-Calling Engine + Optional Google Gemini API (`GEMINI_API_KEY`) |
| **DevOps & QA** | `pytest` (8 automated integration tests), Docker Compose (Postgres + FastAPI + Nginx), Render & Vercel configs |

---

## Run Locally

```bash
# 1. Backend (FastAPI — http://127.0.0.1:8000 | Docs: /docs)
cd backend
uv venv --python 3.11 .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# 2. Frontend (React + Vite — http://localhost:5173)
cd frontend
npm install
npm run dev

# 3. Run Automated Tests & Production Build
cd backend && .venv/bin/pytest -v
cd frontend && npm run build
```

### One-Command Docker Compose
```bash
docker compose up --build
```

---

## Deploy Live (Free Tier)

1. **Backend on Render**: Connect this repository on [render.com](https://dashboard.render.com) → **New Blueprint** → auto-detects `render.yaml` and deploys FastAPI.
2. **Frontend on Vercel**: Import this repository on [vercel.com/new](https://vercel.com/new) → set **Root Directory** to `frontend` → set `VITE_API_BASE_URL` to your Render backend URL → Deploy.
