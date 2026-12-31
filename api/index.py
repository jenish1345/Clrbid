import asyncio
import os
import sys
from pathlib import Path

# Add backend/ to Python path for Vercel serverless runtime
ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Serverless-safe defaults (uses /tmp SQLite unless PostgreSQL DATABASE_URL is configured)
os.environ.setdefault("DATABASE_URL", "sqlite:////tmp/clrbid.db")
os.environ.setdefault("ENABLE_SCHEDULER", "false")
os.environ.setdefault("CORS_ORIGINS", "*")

from app.database import Base, SessionLocal, engine
from app.main import app
from app.models import Tender
from app.services.ingestion import ensure_default_registry_and_workspace, run_source_sync

_initialized = False


@app.middleware("http")
async def ensure_serverless_bootstrap(request, call_next):
    global _initialized
    if not _initialized:
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        try:
            ensure_default_registry_and_workspace(db)
            if db.query(Tender).count() == 0:
                await run_source_sync(db, trigger_type="scheduled")
            _initialized = True
        finally:
            db.close()
    return await call_next(request)
