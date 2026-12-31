from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional
from sqlalchemy import and_, case, desc, func
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import DataSource, SavedTender, Tender


def _serialize_tender_base(t: Tender, saved_map: Dict[int, SavedTender]) -> Dict[str, Any]:
    saved = saved_map.get(t.id)
    return {
        "id": t.id,
        "tender_id": t.tender_id,
        "reference_number": t.reference_number,
        "title": t.title,
        "description": t.description,
        "organisation": t.organisation,
        "department": t.department,
        "state": t.state,
        "district": t.district,
        "location": t.location,
        "sector": t.sector,
        "tender_category": t.tender_category,
        "procurement_method": t.procurement_method,
        "published_date": t.published_date,
        "closing_date": t.closing_date,
        "estimated_value_inr": t.estimated_value_inr,
        "emd_amount_inr": t.emd_amount_inr,
        "tender_fee_inr": t.tender_fee_inr,
        "currency": t.currency,
        "status": t.status,
        "has_corrigendum": t.has_corrigendum,
        "corrigendum_notes": t.corrigendum_notes,
        "source_code": t.source_code,
        "source_name": t.source_name,
        "source_url": t.source_url,
        "portal_search_hint": t.portal_search_hint,
        "last_verified_at": t.last_verified_at,
        "is_saved": saved is not None,
        "saved_status": saved.application_status if saved else None,
    }


def compute_dashboard_overview(db: Session, user_id: int) -> Dict[str, Any]:
    """Pure SQL GROUP BY & aggregate queries — scales to 1M+ rows without loading table into memory."""
    settings = get_settings()
    ref_date: date = settings.reference_date
    ref_start = datetime.combine(ref_date, datetime.min.time())
    ref_end = datetime.combine(ref_date, datetime.max.time())
    start_7d = datetime.combine(ref_date - timedelta(days=7), datetime.min.time())
    end_7d = datetime.combine(ref_date + timedelta(days=7), datetime.max.time())
    start_30d = datetime.combine(ref_date - timedelta(days=30), datetime.min.time())

    active_statuses = ("active", "closing_soon")

    # 1. Single SQL aggregate pass for KPIs
    kpi_row = db.query(
        func.count(Tender.id).label("total_tenders"),
        func.sum(case((Tender.status.in_(active_statuses), 1), else_=0)).label("total_active"),
        func.sum(
            case(
                (and_(Tender.published_date >= start_7d, Tender.published_date <= ref_end), 1),
                else_=0,
            )
        ).label("newly_pub_7d"),
        func.sum(
            case(
                (
                    and_(
                        Tender.status.in_(active_statuses),
                        Tender.closing_date >= ref_start,
                        Tender.closing_date <= ref_end,
                    ),
                    1,
                ),
                else_=0,
            )
        ).label("closing_today"),
        func.sum(
            case(
                (
                    and_(
                        Tender.status.in_(active_statuses),
                        Tender.closing_date >= ref_start,
                        Tender.closing_date <= end_7d,
                    ),
                    1,
                ),
                else_=0,
            )
        ).label("closing_7d"),
        func.sum(
            case(
                (and_(Tender.status.in_(active_statuses), Tender.estimated_value_inr.isnot(None), Tender.estimated_value_inr > 0), Tender.estimated_value_inr),
                else_=None,
            )
        ).label("verified_sum"),
        func.sum(
            case(
                (and_(Tender.status.in_(active_statuses), Tender.estimated_value_inr.isnot(None), Tender.estimated_value_inr > 0), 1),
                else_=0,
            )
        ).label("verified_cnt"),
    ).one()

    # 2. Pure SQL GROUP BY publication day (last 30 days)
    pub_day_expr = func.date(Tender.published_date)
    pub_rows = (
        db.query(pub_day_expr.label("d"), func.count(Tender.id).label("cnt"))
        .filter(Tender.published_date >= start_30d, Tender.published_date <= ref_end)
        .group_by(pub_day_expr)
        .all()
    )
    pub_by_day = {str(r.d): int(r.cnt) for r in pub_rows if r.d is not None}

    activity_series = []
    cur = ref_date - timedelta(days=30)
    while cur <= ref_date:
        key = cur.isoformat()
        activity_series.append({"date": cur.strftime("%d %b"), "iso": key, "published": pub_by_day.get(key, 0)})
        cur += timedelta(days=1)

    # 3. Pure SQL GROUP BY state (active)
    state_rows = (
        db.query(Tender.state, func.count(Tender.id).label("cnt"))
        .filter(Tender.status.in_(active_statuses))
        .group_by(Tender.state)
        .order_by(desc("cnt"))
        .limit(10)
        .all()
    )
    state_distribution = [{"state": r[0], "count": int(r[1])} for r in state_rows]

    # 4. Pure SQL GROUP BY sector (active)
    sector_rows = (
        db.query(Tender.sector, func.count(Tender.id).label("cnt"))
        .filter(Tender.status.in_(active_statuses))
        .group_by(Tender.sector)
        .order_by(desc("cnt"))
        .limit(10)
        .all()
    )
    sector_distribution = [{"sector": r[0], "count": int(r[1])} for r in sector_rows]

    # 5. Recent active tenders (LIMIT 8 in SQL)
    recent = (
        db.query(Tender)
        .filter(Tender.status.in_(active_statuses))
        .order_by(desc(Tender.published_date), desc(Tender.id))
        .limit(8)
        .all()
    )
    recent_ids = [t.id for t in recent]
    saved_map = (
        {
            s.tender_db_id: s
            for s in db.query(SavedTender)
            .filter(SavedTender.user_id == user_id, SavedTender.tender_db_id.in_(recent_ids))
            .all()
        }
        if recent_ids
        else {}
    )

    sources: List[DataSource] = (
        db.query(DataSource).order_by(desc(DataSource.record_count), DataSource.name.asc()).all()
    )
    last_synced = max((s.last_synced_at for s in sources if s.last_synced_at), default=None)

    verified_sum = float(kpi_row.verified_sum) if kpi_row.verified_sum is not None else None

    return {
        "reference_date": ref_date,
        "last_synced_at": last_synced,
        "total_tenders": int(kpi_row.total_tenders or 0),
        "total_active_tenders": int(kpi_row.total_active or 0),
        "newly_published_7d": int(kpi_row.newly_pub_7d or 0),
        "closing_today": int(kpi_row.closing_today or 0),
        "closing_within_7_days": int(kpi_row.closing_7d or 0),
        "verified_total_value_inr": round(verified_sum, 2) if verified_sum else None,
        "verified_value_count": int(kpi_row.verified_cnt or 0),
        "activity_series": activity_series,
        "state_distribution": state_distribution,
        "sector_distribution": sector_distribution,
        "recent_tenders": [_serialize_tender_base(t, saved_map) for t in recent],
        "sources": sources,
    }


def compute_analytics(
    db: Session,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    state: Optional[str] = None,
    sector: Optional[str] = None,
    only_active: bool = False,
) -> Dict[str, Any]:
    """Pure SQL analytics engine using GROUP BY and SQL CASE bucketing."""
    settings = get_settings()
    ref_date = settings.reference_date
    active_statuses = ("active", "closing_soon")

    conditions = []
    if state:
        conditions.append(Tender.state == state)
    if sector:
        conditions.append(Tender.sector == sector)
    if only_active:
        conditions.append(Tender.status.in_(active_statuses))
    if date_from:
        conditions.append(Tender.published_date >= datetime.combine(date_from, datetime.min.time()))
    if date_to:
        conditions.append(Tender.published_date <= datetime.combine(date_to, datetime.max.time()))

    def _filtered(query):
        return query.filter(*conditions) if conditions else query

    total_count = _filtered(db.query(func.count(Tender.id))).scalar() or 0

    # 1. Published over time (SQL GROUP BY date)
    pub_day = func.date(Tender.published_date)
    pub_rows = (
        _filtered(db.query(pub_day.label("d"), func.count(Tender.id).label("cnt")))
        .filter(Tender.published_date.isnot(None))
        .group_by(pub_day)
        .order_by(pub_day.asc())
        .all()
    )
    published_over_time = [
        {"date": datetime.strptime(str(r.d), "%Y-%m-%d").strftime("%d %b"), "iso": str(r.d), "count": int(r.cnt)}
        for r in pub_rows
        if r.d is not None
    ]

    # 2. By state
    by_state = [
        {"state": r[0], "count": int(r[1])}
        for r in _filtered(db.query(Tender.state, func.count(Tender.id).label("cnt")))
        .group_by(Tender.state)
        .order_by(desc("cnt"))
        .limit(12)
        .all()
    ]

    # 3. By sector
    by_sector = [
        {"sector": r[0], "count": int(r[1])}
        for r in _filtered(db.query(Tender.sector, func.count(Tender.id).label("cnt")))
        .group_by(Tender.sector)
        .order_by(desc("cnt"))
        .limit(12)
        .all()
    ]

    # 4. By organisation
    by_organisation = [
        {"organisation": r[0][:48], "full_name": r[0], "count": int(r[1])}
        for r in _filtered(db.query(Tender.organisation, func.count(Tender.id).label("cnt")))
        .group_by(Tender.organisation)
        .order_by(desc("cnt"))
        .limit(10)
        .all()
    ]

    # 5. Upcoming deadline buckets in SQL CASE
    d0_start = datetime.combine(ref_date, datetime.min.time())
    d0_end = datetime.combine(ref_date, datetime.max.time())
    d7_end = datetime.combine(ref_date + timedelta(days=7), datetime.max.time())
    d14_end = datetime.combine(ref_date + timedelta(days=14), datetime.max.time())
    d30_end = datetime.combine(ref_date + timedelta(days=30), datetime.max.time())

    dl_row = (
        _filtered(
            db.query(
                func.sum(case((and_(Tender.closing_date >= d0_start, Tender.closing_date <= d0_end), 1), else_=0)).label("today"),
                func.sum(case((and_(Tender.closing_date > d0_end, Tender.closing_date <= d7_end), 1), else_=0)).label("d1_7"),
                func.sum(case((and_(Tender.closing_date > d7_end, Tender.closing_date <= d14_end), 1), else_=0)).label("d8_14"),
                func.sum(case((and_(Tender.closing_date > d14_end, Tender.closing_date <= d30_end), 1), else_=0)).label("d15_30"),
                func.sum(case((Tender.closing_date > d30_end, 1), else_=0)).label("d30_plus"),
            )
        )
        .filter(Tender.status.in_(active_statuses), Tender.closing_date.isnot(None))
        .one()
    )
    upcoming_deadlines = [
        {"window": "Closing Today", "count": int(dl_row.today or 0)},
        {"window": "1–7 Days", "count": int(dl_row.d1_7 or 0)},
        {"window": "8–14 Days", "count": int(dl_row.d8_14 or 0)},
        {"window": "15–30 Days", "count": int(dl_row.d15_30 or 0)},
        {"window": "30+ Days", "count": int(dl_row.d30_plus or 0)},
    ]

    # 6. Verified tender value distribution in SQL CASE
    val_row = _filtered(
        db.query(
            func.sum(case((and_(Tender.estimated_value_inr.isnot(None), Tender.estimated_value_inr < 2_500_000), 1), else_=0)).label("u25"),
            func.sum(case((and_(Tender.estimated_value_inr >= 2_500_000, Tender.estimated_value_inr < 10_000_000), 1), else_=0)).label("b25_1cr"),
            func.sum(case((and_(Tender.estimated_value_inr >= 10_000_000, Tender.estimated_value_inr < 100_000_000), 1), else_=0)).label("b1_10cr"),
            func.sum(case((Tender.estimated_value_inr >= 100_000_000, 1), else_=0)).label("a10cr"),
            func.sum(case((Tender.estimated_value_inr.is_(None), 1), else_=0)).label("undisclosed"),
            func.sum(case((Tender.estimated_value_inr.isnot(None), 1), else_=0)).label("verified"),
        )
    ).one()

    value_distribution = [
        {"range": "Under ₹25L", "count": int(val_row.u25 or 0)},
        {"range": "₹25L – ₹1Cr", "count": int(val_row.b25_1cr or 0)},
        {"range": "₹1Cr – ₹10Cr", "count": int(val_row.b1_10cr or 0)},
        {"range": "Above ₹10Cr", "count": int(val_row.a10cr or 0)},
        {"range": "Not Disclosed in Feed", "count": int(val_row.undisclosed or 0)},
    ]
    verified_cnt = int(val_row.verified or 0)
    value_coverage_note = (
        f"{verified_cnt} of {total_count} retrieved tenders disclose an explicit estimated value "
        "(either from official notice text or uploaded NIT/RFP PDF extraction). Undisclosed values are never fabricated."
    )

    return {
        "reference_date": ref_date,
        "published_over_time": published_over_time,
        "by_state": by_state,
        "by_sector": by_sector,
        "by_organisation": by_organisation,
        "upcoming_deadlines": upcoming_deadlines,
        "value_distribution": value_distribution,
        "value_coverage_note": value_coverage_note,
    }
