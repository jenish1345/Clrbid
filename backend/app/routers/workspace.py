from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AlertNotification, AlertRule, BusinessProfile, SavedTender, Tender, TenderList, User
from ..schemas import (
    AlertNotificationOut,
    AlertRuleCreate,
    AlertRuleOut,
    AlertRuleUpdate,
    BusinessProfileOut,
    BusinessProfileUpdate,
    SavedTenderOut,
    SaveTenderRequest,
    TenderListCreate,
    TenderListOut,
    UpdateSavedTenderRequest,
)
from ..services.analytics import _serialize_tender_base
from ..services.auth_service import get_current_user
from ..services.ingestion import evaluate_alert_notifications

router = APIRouter(prefix="/api/workspace", tags=["Workspace"])


def _count_alert_matches(db: Session, rule: AlertRule) -> int:
    q = db.query(Tender).filter(Tender.status.in_(["active", "closing_soon"]))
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
    return q.count()


# --- Personal Tender Lists (User-Scoped) ---
@router.get("/lists", response_model=List[TenderListOut])
def get_tender_lists(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    lists = db.query(TenderList).filter(TenderList.user_id == current_user.id).order_by(TenderList.created_at.asc()).all()
    out = []
    for lst in lists:
        cnt = db.query(SavedTender).filter(SavedTender.user_id == current_user.id, SavedTender.list_id == lst.id).count()
        out.append(
            TenderListOut(
                id=lst.id,
                name=lst.name,
                description=lst.description,
                color=lst.color,
                item_count=cnt,
                created_at=lst.created_at,
            )
        )
    return out


@router.post("/lists", response_model=TenderListOut)
def create_tender_list(
    payload: TenderListCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = (
        db.query(TenderList)
        .filter(TenderList.user_id == current_user.id, TenderList.name == payload.name.strip())
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="A list with this name already exists.")
    lst = TenderList(
        user_id=current_user.id,
        name=payload.name.strip(),
        description=payload.description,
        color=payload.color,
    )
    db.add(lst)
    db.commit()
    db.refresh(lst)
    return TenderListOut(
        id=lst.id,
        name=lst.name,
        description=lst.description,
        color=lst.color,
        item_count=0,
        created_at=lst.created_at,
    )


@router.delete("/lists/{list_id}")
def delete_tender_list(list_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    lst = db.query(TenderList).filter(TenderList.id == list_id, TenderList.user_id == current_user.id).first()
    if not lst:
        raise HTTPException(status_code=404, detail="List not found")
    db.delete(lst)
    db.commit()
    return {"deleted": True}


# --- Saved Tenders (User-Scoped) ---
@router.get("/saved", response_model=List[SavedTenderOut])
def list_saved_tenders(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    entries = (
        db.query(SavedTender)
        .filter(SavedTender.user_id == current_user.id)
        .order_by(desc(SavedTender.updated_at))
        .all()
    )
    saved_map = {e.tender_db_id: e for e in entries}
    out = []
    for e in entries:
        if not e.tender:
            continue
        out.append(
            SavedTenderOut(
                id=e.id,
                tender_db_id=e.tender_db_id,
                list_id=e.list_id,
                list_name=e.tender_list.name if e.tender_list else None,
                application_status=e.application_status,
                notes=e.notes,
                reminder_date=e.reminder_date,
                created_at=e.created_at,
                updated_at=e.updated_at,
                tender=_serialize_tender_base(e.tender, saved_map),
            )
        )
    return out


@router.post("/saved", response_model=SavedTenderOut)
def save_tender(
    payload: SaveTenderRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tender = db.query(Tender).filter(Tender.id == payload.tender_db_id).first()
    if not tender:
        raise HTTPException(status_code=404, detail="Tender not found")

    entry = (
        db.query(SavedTender)
        .filter(SavedTender.user_id == current_user.id, SavedTender.tender_db_id == payload.tender_db_id)
        .first()
    )
    if entry:
        if payload.list_id is not None:
            entry.list_id = payload.list_id
        entry.application_status = payload.application_status
        if payload.notes is not None:
            entry.notes = payload.notes
        if payload.reminder_date is not None:
            entry.reminder_date = payload.reminder_date
    else:
        entry = SavedTender(
            user_id=current_user.id,
            tender_db_id=payload.tender_db_id,
            list_id=payload.list_id,
            application_status=payload.application_status,
            notes=payload.notes,
            reminder_date=payload.reminder_date,
        )
        db.add(entry)
    db.commit()
    db.refresh(entry)
    return SavedTenderOut(
        id=entry.id,
        tender_db_id=entry.tender_db_id,
        list_id=entry.list_id,
        list_name=entry.tender_list.name if entry.tender_list else None,
        application_status=entry.application_status,
        notes=entry.notes,
        reminder_date=entry.reminder_date,
        created_at=entry.created_at,
        updated_at=entry.updated_at,
        tender=_serialize_tender_base(tender, {tender.id: entry}),
    )


@router.patch("/saved/{tender_db_id}", response_model=SavedTenderOut)
def update_saved_tender(
    tender_db_id: int,
    payload: UpdateSavedTenderRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    entry = (
        db.query(SavedTender)
        .filter(SavedTender.user_id == current_user.id, SavedTender.tender_db_id == tender_db_id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Saved tender not found")

    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(entry, k, v)
    db.commit()
    db.refresh(entry)
    return SavedTenderOut(
        id=entry.id,
        tender_db_id=entry.tender_db_id,
        list_id=entry.list_id,
        list_name=entry.tender_list.name if entry.tender_list else None,
        application_status=entry.application_status,
        notes=entry.notes,
        reminder_date=entry.reminder_date,
        created_at=entry.created_at,
        updated_at=entry.updated_at,
        tender=_serialize_tender_base(entry.tender, {entry.tender_db_id: entry}),
    )


@router.delete("/saved/{tender_db_id}")
def unsave_tender(tender_db_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    entry = (
        db.query(SavedTender)
        .filter(SavedTender.user_id == current_user.id, SavedTender.tender_db_id == tender_db_id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Saved tender not found")
    db.delete(entry)
    db.commit()
    return {"deleted": True}


# --- Alert Rules & Alert Inbox (User-Scoped) ---
@router.get("/alerts", response_model=List[AlertRuleOut])
def list_alerts(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rules = (
        db.query(AlertRule)
        .filter(AlertRule.user_id == current_user.id)
        .order_by(desc(AlertRule.created_at))
        .all()
    )
    return [
        AlertRuleOut(
            id=r.id,
            name=r.name,
            keywords=r.keywords,
            state=r.state,
            sector=r.sector,
            category=r.category,
            max_emd_inr=r.max_emd_inr,
            is_active=r.is_active,
            frequency=r.frequency,
            matching_count=_count_alert_matches(db, r),
            created_at=r.created_at,
        )
        for r in rules
    ]


@router.post("/alerts", response_model=AlertRuleOut)
def create_alert(
    payload: AlertRuleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rule = AlertRule(user_id=current_user.id, **payload.model_dump())
    db.add(rule)
    db.commit()
    db.refresh(rule)
    evaluate_alert_notifications(db)
    return AlertRuleOut(
        id=rule.id,
        name=rule.name,
        keywords=rule.keywords,
        state=rule.state,
        sector=rule.sector,
        category=rule.category,
        max_emd_inr=rule.max_emd_inr,
        is_active=rule.is_active,
        frequency=rule.frequency,
        matching_count=_count_alert_matches(db, rule),
        created_at=rule.created_at,
    )


@router.patch("/alerts/{alert_id}", response_model=AlertRuleOut)
def update_alert(
    alert_id: int,
    payload: AlertRuleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rule = db.query(AlertRule).filter(AlertRule.id == alert_id, AlertRule.user_id == current_user.id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Alert rule not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(rule, k, v)
    db.commit()
    db.refresh(rule)
    return AlertRuleOut(
        id=rule.id,
        name=rule.name,
        keywords=rule.keywords,
        state=rule.state,
        sector=rule.sector,
        category=rule.category,
        max_emd_inr=rule.max_emd_inr,
        is_active=rule.is_active,
        frequency=rule.frequency,
        matching_count=_count_alert_matches(db, rule),
        created_at=rule.created_at,
    )


@router.delete("/alerts/{alert_id}")
def delete_alert(alert_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rule = db.query(AlertRule).filter(AlertRule.id == alert_id, AlertRule.user_id == current_user.id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Alert rule not found")
    db.delete(rule)
    db.commit()
    return {"deleted": True}


@router.get("/inbox", response_model=List[AlertNotificationOut])
def get_alert_inbox(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = (
        db.query(AlertNotification, AlertRule, Tender)
        .join(AlertRule, AlertNotification.alert_rule_id == AlertRule.id)
        .join(Tender, AlertNotification.tender_db_id == Tender.id)
        .filter(AlertNotification.user_id == current_user.id)
        .order_by(AlertNotification.is_read.asc(), desc(AlertNotification.created_at))
        .limit(40)
        .all()
    )
    return [
        AlertNotificationOut(
            id=n.id,
            alert_rule_id=r.id,
            alert_name=r.name,
            tender_db_id=t.id,
            tender_id=t.tender_id,
            tender_title=t.title,
            organisation=t.organisation,
            state=t.state,
            closing_date=t.closing_date,
            is_read=n.is_read,
            created_at=n.created_at,
        )
        for n, r, t in rows
    ]


@router.post("/inbox/{notif_id}/read")
def mark_notification_read(notif_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    n = (
        db.query(AlertNotification)
        .filter(AlertNotification.id == notif_id, AlertNotification.user_id == current_user.id)
        .first()
    )
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.is_read = True
    db.commit()
    return {"read": True}


@router.post("/inbox/read-all")
def mark_all_notifications_read(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    db.query(AlertNotification).filter(
        AlertNotification.user_id == current_user.id,
        AlertNotification.is_read.is_(False),
    ).update({"is_read": True})
    db.commit()
    return {"ok": True}


# --- Business Profile (User-Scoped) ---
@router.get("/profile", response_model=BusinessProfileOut)
def get_business_profile(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    profile = db.query(BusinessProfile).filter(BusinessProfile.user_id == current_user.id).first()
    if not profile:
        profile = BusinessProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


@router.put("/profile", response_model=BusinessProfileOut)
def update_business_profile(
    payload: BusinessProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = db.query(BusinessProfile).filter(BusinessProfile.user_id == current_user.id).first()
    if not profile:
        profile = BusinessProfile(user_id=current_user.id, **payload.model_dump())
        db.add(profile)
    else:
        for k, v in payload.model_dump().items():
            setattr(profile, k, v)
    db.commit()
    db.refresh(profile)
    return profile
