import json
import logging
from datetime import datetime
from typing import List, Optional, Tuple
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from ..config import get_settings
from ..connectors.base import NormalizedTender, compute_dedup_hash, infer_status
from ..connectors.portal_registry import OFFICIAL_PORTAL_REGISTRY
from ..connectors.tntenders_verified import fetch_verified_tn_tenders
from ..connectors.worldbank_india import fetch_worldbank_india_tenders
from ..models import AlertNotification, AlertRule, DataSource, SyncRun, Tender
from .auth_service import ensure_demo_user

logger = logging.getLogger(__name__)


def ensure_default_registry_and_workspace(db: Session) -> None:
    """Seed official portal registry and default demo workspace user if empty."""
    now = datetime.utcnow()
    for p in OFFICIAL_PORTAL_REGISTRY:
        existing = db.query(DataSource).filter(DataSource.code == p["code"]).first()
        if not existing:
            db.add(
                DataSource(
                    code=p["code"],
                    name=p["name"],
                    portal_url=p["portal_url"],
                    category=p["category"],
                    integration_mode=p["integration_mode"],
                    status=p["status"],
                    robots_policy=p["robots_policy"],
                    coverage_notes=p["coverage_notes"],
                    last_verified_at=now,
                    record_count=0,
                )
            )
    db.commit()
    ensure_demo_user(db)


def evaluate_alert_notifications(db: Session) -> int:
    """Populate AlertNotification inbox for all active alert rules against open tenders."""
    rules = db.query(AlertRule).filter(AlertRule.is_active.is_(True)).all()
    created = 0
    for rule in rules:
        q = db.query(Tender.id).filter(Tender.status.in_(["active", "closing_soon"]))
        if rule.state:
            q = q.filter(Tender.state == rule.state)
        if rule.sector:
            q = q.filter(Tender.sector == rule.sector)
        if rule.category:
            q = q.filter(Tender.tender_category == rule.category)
        if rule.max_emd_inr is not None:
            q = q.filter(Tender.emd_amount_inr.isnot(None), Tender.emd_amount_inr <= rule.max_emd_inr)
        kws = [k.strip() for k in rule.keywords.split(",") if k.strip()]
        if kws:
            conds = []
            for kw in kws:
                like = f"%{kw}%"
                conds.extend([Tender.title.ilike(like), Tender.description.ilike(like), Tender.sector.ilike(like)])
            q = q.filter(or_(*conds))

        matching_ids = [r[0] for r in q.order_by(Tender.published_date.desc()).limit(15).all()]
        for tid in matching_ids:
            exists = (
                db.query(AlertNotification.id)
                .filter(
                    AlertNotification.user_id == rule.user_id,
                    AlertNotification.alert_rule_id == rule.id,
                    AlertNotification.tender_db_id == tid,
                )
                .first()
            )
            if not exists:
                db.add(
                    AlertNotification(
                        user_id=rule.user_id,
                        alert_rule_id=rule.id,
                        tender_db_id=tid,
                        is_read=False,
                    )
                )
                created += 1
    if created:
        db.commit()
    return created


def upsert_normalized_tenders(
    db: Session,
    source_code: str,
    records: List[NormalizedTender],
) -> Tuple[int, int, int]:
    """Upsert normalized tenders with deduplication. Returns (inserted, updated, deduplicated)."""
    settings = get_settings()
    inserted = 0
    updated = 0
    deduplicated = 0

    for rec in records:
        dedup_hash = compute_dedup_hash(rec.tender_id, rec.reference_number, rec.title, rec.organisation)
        computed_status = rec.status or infer_status(
            rec.published_date,
            rec.closing_date,
            settings.reference_date,
            explicit_notice_type=rec.procurement_method,
            title=rec.title,
        )

        existing = (
            db.query(Tender)
            .filter(Tender.source_code == rec.source_code, Tender.tender_id == rec.tender_id)
            .first()
        )
        if existing:
            existing.title = rec.title
            existing.description = rec.description or existing.description
            existing.notice_html = rec.notice_html or existing.notice_html
            existing.organisation = rec.organisation
            existing.department = rec.department or existing.department
            existing.state = rec.state
            existing.district = rec.district or existing.district
            existing.location = rec.location or existing.location
            existing.sector = rec.sector
            existing.tender_category = rec.tender_category
            existing.procurement_method = rec.procurement_method or existing.procurement_method
            existing.published_date = rec.published_date or existing.published_date
            existing.closing_date = rec.closing_date or existing.closing_date
            if rec.estimated_value_inr is not None:
                existing.estimated_value_inr = rec.estimated_value_inr
            if rec.emd_amount_inr is not None:
                existing.emd_amount_inr = rec.emd_amount_inr
            if rec.tender_fee_inr is not None:
                existing.tender_fee_inr = rec.tender_fee_inr
            existing.status = computed_status
            existing.has_corrigendum = rec.has_corrigendum or existing.has_corrigendum
            existing.corrigendum_notes = rec.corrigendum_notes or existing.corrigendum_notes
            existing.source_url = rec.source_url
            existing.documents_json = json.dumps(rec.documents) if rec.documents else existing.documents_json
            existing.last_verified_at = rec.last_verified_at
            updated += 1
            continue

        dup = db.query(Tender).filter(Tender.dedup_hash == dedup_hash).first()
        if dup:
            deduplicated += 1
            continue

        db.add(
            Tender(
                dedup_hash=dedup_hash,
                tender_id=rec.tender_id,
                reference_number=rec.reference_number,
                title=rec.title,
                description=rec.description,
                notice_html=rec.notice_html,
                organisation=rec.organisation,
                department=rec.department,
                state=rec.state,
                district=rec.district,
                location=rec.location,
                sector=rec.sector,
                tender_category=rec.tender_category,
                procurement_method=rec.procurement_method,
                published_date=rec.published_date,
                closing_date=rec.closing_date,
                estimated_value_inr=rec.estimated_value_inr,
                emd_amount_inr=rec.emd_amount_inr,
                tender_fee_inr=rec.tender_fee_inr,
                currency=rec.currency,
                status=computed_status,
                has_corrigendum=rec.has_corrigendum,
                corrigendum_notes=rec.corrigendum_notes,
                source_code=rec.source_code,
                source_name=rec.source_name,
                source_url=rec.source_url,
                portal_search_hint=rec.portal_search_hint,
                documents_json=json.dumps(rec.documents) if rec.documents else None,
                contact_name=rec.contact_name,
                contact_email=rec.contact_email,
                contact_phone=rec.contact_phone,
                contact_address=rec.contact_address,
                last_verified_at=rec.last_verified_at,
            )
        )
        inserted += 1

    db.commit()

    ds = db.query(DataSource).filter(DataSource.code == source_code).first()
    if ds:
        count = db.query(func.count(Tender.id)).filter(Tender.source_code == source_code).scalar() or 0
        ds.record_count = count
        ds.last_synced_at = datetime.utcnow()
        ds.last_verified_at = datetime.utcnow()
        db.commit()

    evaluate_alert_notifications(db)
    return inserted, updated, deduplicated


async def run_source_sync(
    db: Session,
    source_code: Optional[str] = None,
    trigger_type: str = "manual",
) -> List[SyncRun]:
    """Run ingestion for one or all automated/verified sources and log SyncRun records."""
    ensure_default_registry_and_workspace(db)
    targets = [source_code] if source_code else ["tntenders", "worldbank_india"]
    runs: List[SyncRun] = []

    for code in targets:
        run = SyncRun(source_code=code, trigger_type=trigger_type, started_at=datetime.utcnow(), status="running")
        db.add(run)
        db.commit()
        db.refresh(run)

        try:
            if code == "tntenders":
                records = fetch_verified_tn_tenders()
                ins, upd, dedup = upsert_normalized_tenders(db, code, records)
                run.fetched_count = len(records)
                run.inserted_count = ins
                run.updated_count = upd
                run.deduplicated_count = dedup
                run.status = "success"
                run.message = (
                    f"Loaded {len(records)} verified active Consultancy tenders from tntenders.gov.in "
                    f"(verified snapshot 31-Dec-2026)."
                )
            elif code == "worldbank_india":
                records = await fetch_worldbank_india_tenders(rows=120)
                ins, upd, dedup = upsert_normalized_tenders(db, code, records)
                run.fetched_count = len(records)
                run.inserted_count = ins
                run.updated_count = upd
                run.deduplicated_count = dedup
                run.status = "success"
                run.message = f"Live synced {len(records)} official Indian public procurement notices via World Bank v2 API."
            else:
                run.status = "skipped"
                run.message = f"Portal '{code}' is manual/CAPTCHA/robots restricted; automated crawl skipped by policy."
        except Exception as exc:
            logger.exception("Sync failed for %s", code)
            run.status = "failed"
            run.message = f"Sync error: {type(exc).__name__}: {exc}"
            ds = db.query(DataSource).filter(DataSource.code == code).first()
            if ds:
                ds.status = "degraded"

        run.finished_at = datetime.utcnow()
        db.commit()
        db.refresh(run)
        runs.append(run)

    return runs
