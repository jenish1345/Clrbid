from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import desc
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..models import DataSource, SyncRun
from ..schemas import DataSourceOut, ImportResultOut, SyncRunOut
from ..services.ingestion import run_source_sync
from ..services.portal_importer import import_portal_export

router = APIRouter(prefix="/api/sources", tags=["Data Sources"])


@router.get("", response_model=List[DataSourceOut])
def list_sources(db: Session = Depends(get_db)):
    return db.query(DataSource).order_by(desc(DataSource.record_count), DataSource.name.asc()).all()


@router.post("/sync", response_model=List[SyncRunOut])
async def trigger_sync(source_code: Optional[str] = None, db: Session = Depends(get_db)):
    return await run_source_sync(db, source_code=source_code, trigger_type="manual")


@router.post("/import", response_model=ImportResultOut)
async def import_portal_file(
    source_code: str = Form("tntenders"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Human-in-the-loop CSV/Excel/JSON importer for CAPTCHA-gated portals (tntenders, CPPP, GeM, State NIC)."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required.")
    ext = file.filename.lower()
    if not (ext.endswith(".csv") or ext.endswith(".xlsx") or ext.endswith(".json")):
        raise HTTPException(status_code=400, detail="Supported formats: .csv, .xlsx, .json")

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Import file exceeds 10 MB limit.")

    try:
        return import_portal_export(db, filename=file.filename, content=content, source_code=source_code)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Import failed: {exc}")


@router.get("/sync-runs", response_model=List[SyncRunOut])
def list_sync_runs(limit: int = 20, db: Session = Depends(get_db)):
    return db.query(SyncRun).order_by(desc(SyncRun.started_at)).limit(limit).all()


@router.get("/scheduler")
def get_scheduler_status():
    settings = get_settings()
    return {
        "enabled": settings.enable_scheduler,
        "interval_hours": settings.sync_interval_hours,
        "connectors": ["worldbank_india", "tntenders"],
    }
