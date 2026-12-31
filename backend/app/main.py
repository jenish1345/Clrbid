import logging
from contextlib import asynccontextmanager
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import Base, SessionLocal, engine
from .models import Tender
from .routers import ai, analytics, auth, dashboard, sources, tenders, workspace
from .services.ingestion import ensure_default_registry_and_workspace, run_source_sync

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler()


async def _scheduled_sync_job():
    logger.info("APScheduler running periodic live tender sync...")
    db = SessionLocal()
    try:
        await run_source_sync(db, source_code="worldbank_india", trigger_type="scheduled")
    except Exception:
        logger.exception("Scheduled sync failed")
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_default_registry_and_workspace(db)
        if db.query(Tender).count() == 0:
            logger.info("Initial database empty — running initial ingestion of verified official Indian tenders...")
            await run_source_sync(db, trigger_type="scheduled")
    finally:
        db.close()

    if settings.enable_scheduler:
        scheduler.add_job(
            _scheduled_sync_job,
            "interval",
            hours=settings.sync_interval_hours,
            id="periodic_tender_sync",
            replace_existing=True,
        )
        scheduler.start()
        logger.info("APScheduler started: syncing live connectors every %dh", settings.sync_interval_hours)

    yield

    if scheduler.running:
        scheduler.shutdown(wait=False)


settings = get_settings()

app = FastAPI(
    title="TenderScope AI API",
    description=(
        "Enterprise Indian Government Tender Intelligence Platform API v2.0. "
        "Pure SQL analytics, NIT/RFP PDF extraction with page citations, human-in-the-loop portal importer, "
        "multi-user JWT workspaces, scheduled live sync, and grounded SQL tool-calling AI."
    ),
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(tenders.router)
app.include_router(analytics.router)
app.include_router(sources.router)
app.include_router(workspace.router)
app.include_router(ai.router)


@app.get("/api/health", tags=["System"])
def health():
    return {
        "status": "ok",
        "app": settings.app_name,
        "version": settings.app_version,
        "reference_date": settings.reference_date.isoformat(),
        "scheduler_running": scheduler.running,
    }
