import json
import math
from datetime import date, datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import Response
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..models import DataSource, SavedTender, Tender, TenderDocument, User
from ..schemas import DocumentLink, FilterFacets, TenderDetail, TenderListResponse, UploadedPdfOut
from ..services.analytics import _serialize_tender_base
from ..services.auth_service import get_current_user
from ..services.export_service import export_tenders_csv, export_tenders_xlsx
from ..services.pdf_extractor import process_uploaded_nit_pdf

router = APIRouter(prefix="/api/tenders", tags=["Tenders"])


def _apply_tender_filters(
    query,
    q: Optional[str] = None,
    state: Optional[str] = None,
    district: Optional[str] = None,
    department: Optional[str] = None,
    organisation: Optional[str] = None,
    sector: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    source_code: Optional[str] = None,
    pub_from: Optional[date] = None,
    pub_to: Optional[date] = None,
    close_from: Optional[date] = None,
    close_to: Optional[date] = None,
    min_value: Optional[float] = None,
    max_value: Optional[float] = None,
    date_preset: Optional[str] = None,
):
    settings = get_settings()
    ref_date = settings.reference_date

    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Tender.title.ilike(like),
                Tender.tender_id.ilike(like),
                Tender.reference_number.ilike(like),
                Tender.organisation.ilike(like),
                Tender.department.ilike(like),
                Tender.location.ilike(like),
                Tender.state.ilike(like),
                Tender.sector.ilike(like),
                Tender.description.ilike(like),
            )
        )

    if state:
        query = query.filter(Tender.state == state)
    if district:
        query = query.filter(Tender.district == district)
    if department:
        query = query.filter(Tender.department.ilike(f"%{department}%"))
    if organisation:
        query = query.filter(Tender.organisation.ilike(f"%{organisation}%"))
    if sector:
        query = query.filter(Tender.sector == sector)
    if category:
        query = query.filter(Tender.tender_category == category)
    if status:
        if status == "open":
            query = query.filter(Tender.status.in_(["active", "closing_soon"]))
        else:
            query = query.filter(Tender.status == status)
    if source_code:
        query = query.filter(Tender.source_code == source_code)

    if date_preset == "today":
        pub_from = ref_date
        pub_to = ref_date
    elif date_preset == "last_7d":
        pub_from = ref_date - timedelta(days=7)
        pub_to = ref_date
    elif date_preset == "last_30d":
        pub_from = ref_date - timedelta(days=30)
        pub_to = ref_date
    elif date_preset == "as_of_ref":
        pub_to = ref_date
        query = query.filter(Tender.status.in_(["active", "closing_soon"]))
    elif date_preset == "closing_7d":
        close_from = ref_date
        close_to = ref_date + timedelta(days=7)
        query = query.filter(Tender.status.in_(["active", "closing_soon"]))

    if pub_from:
        query = query.filter(Tender.published_date >= datetime.combine(pub_from, datetime.min.time()))
    if pub_to:
        query = query.filter(Tender.published_date <= datetime.combine(pub_to, datetime.max.time()))
    if close_from:
        query = query.filter(Tender.closing_date >= datetime.combine(close_from, datetime.min.time()))
    if close_to:
        query = query.filter(Tender.closing_date <= datetime.combine(close_to, datetime.max.time()))

    if min_value is not None:
        query = query.filter(Tender.estimated_value_inr.isnot(None), Tender.estimated_value_inr >= min_value)
    if max_value is not None:
        query = query.filter(Tender.estimated_value_inr.isnot(None), Tender.estimated_value_inr <= max_value)

    return query


@router.get("/facets", response_model=FilterFacets)
def get_filter_facets(db: Session = Depends(get_db)):
    """Pure SQL DISTINCT facet queries — never loads full table into memory."""
    def _distinct(col, limit: Optional[int] = None):
        q = db.query(col).filter(col.isnot(None), col != "").distinct().order_by(col.asc())
        if limit:
            q = q.limit(limit)
        return [r[0] for r in q.all()]

    sources = db.query(DataSource).order_by(DataSource.name.asc()).all()
    return FilterFacets(
        states=_distinct(Tender.state),
        districts=_distinct(Tender.district, limit=120),
        departments=_distinct(Tender.department, limit=80),
        organisations=_distinct(Tender.organisation, limit=80),
        sectors=_distinct(Tender.sector),
        categories=_distinct(Tender.tender_category),
        statuses=_distinct(Tender.status),
        sources=[{"code": s.code, "name": s.name, "status": s.status} for s in sources],
    )


@router.get("", response_model=TenderListResponse)
def list_tenders(
    q: Optional[str] = None,
    state: Optional[str] = None,
    district: Optional[str] = None,
    department: Optional[str] = None,
    organisation: Optional[str] = None,
    sector: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    source_code: Optional[str] = None,
    pub_from: Optional[date] = None,
    pub_to: Optional[date] = None,
    close_from: Optional[date] = None,
    close_to: Optional[date] = None,
    min_value: Optional[float] = None,
    max_value: Optional[float] = None,
    date_preset: Optional[str] = None,
    sort_by: str = Query("published_date", pattern="^(published_date|closing_date|title|organisation|state|estimated_value_inr)$"),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    settings = get_settings()
    query = _apply_tender_filters(
        db.query(Tender),
        q=q,
        state=state,
        district=district,
        department=department,
        organisation=organisation,
        sector=sector,
        category=category,
        status=status,
        source_code=source_code,
        pub_from=pub_from,
        pub_to=pub_to,
        close_from=close_from,
        close_to=close_to,
        min_value=min_value,
        max_value=max_value,
        date_preset=date_preset,
    )

    total = query.count()
    sort_col = getattr(Tender, sort_by)
    order_clause = desc(sort_col) if sort_dir == "desc" else asc(sort_col)
    items = query.order_by(order_clause, desc(Tender.id)).offset((page - 1) * page_size).limit(page_size).all()

    item_ids = [t.id for t in items]
    saved_map = (
        {
            s.tender_db_id: s
            for s in db.query(SavedTender)
            .filter(SavedTender.user_id == current_user.id, SavedTender.tender_db_id.in_(item_ids))
            .all()
        }
        if item_ids
        else {}
    )
    return TenderListResponse(
        items=[_serialize_tender_base(t, saved_map) for t in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
        reference_date=settings.reference_date,
    )


@router.get("/export")
def export_tenders(
    fmt: str = Query("csv", pattern="^(csv|xlsx)$"),
    ids: Optional[str] = None,
    q: Optional[str] = None,
    state: Optional[str] = None,
    sector: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    source_code: Optional[str] = None,
    date_preset: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Tender)
    if ids:
        id_list: List[int] = [int(x.strip()) for x in ids.split(",") if x.strip().isdigit()]
        if id_list:
            query = query.filter(Tender.id.in_(id_list))
    else:
        query = _apply_tender_filters(
            query,
            q=q,
            state=state,
            sector=sector,
            category=category,
            status=status,
            source_code=source_code,
            date_preset=date_preset,
        )

    tenders = query.order_by(desc(Tender.published_date)).limit(1000).all()
    if fmt == "xlsx":
        data = export_tenders_xlsx(tenders)
        return Response(
            content=data,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": 'attachment; filename="tenderscope-export.xlsx"'},
        )
    data = export_tenders_csv(tenders)
    return Response(
        content=data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="tenderscope-export.csv"'},
    )


@router.get("/{tender_db_id}", response_model=TenderDetail)
def get_tender_detail(
    tender_db_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tender = db.query(Tender).filter(Tender.id == tender_db_id).first()
    if not tender:
        raise HTTPException(status_code=404, detail="Tender not found")

    saved = (
        db.query(SavedTender)
        .filter(SavedTender.user_id == current_user.id, SavedTender.tender_db_id == tender.id)
        .first()
    )
    docs: List[DocumentLink] = []
    if tender.documents_json:
        try:
            docs = [DocumentLink(**d) for d in json.loads(tender.documents_json)]
        except Exception:
            docs = []

    pdf_rows = (
        db.query(TenderDocument)
        .filter(TenderDocument.tender_db_id == tender.id)
        .order_by(desc(TenderDocument.created_at))
        .all()
    )
    uploaded_pdfs = [
        UploadedPdfOut(
            id=p.id,
            tender_db_id=p.tender_db_id,
            filename=p.filename,
            page_count=p.page_count,
            provider=p.provider,
            extracted=json.loads(p.extracted_json) if p.extracted_json else {},
            created_at=p.created_at,
        )
        for p in pdf_rows
    ]

    base = _serialize_tender_base(tender, {tender.id: saved} if saved else {})
    return TenderDetail(
        **base,
        notice_html=tender.notice_html,
        documents=docs,
        uploaded_pdfs=uploaded_pdfs,
        contact_name=tender.contact_name,
        contact_email=tender.contact_email,
        contact_phone=tender.contact_phone,
        contact_address=tender.contact_address,
    )


@router.post("/{tender_db_id}/documents", response_model=UploadedPdfOut)
async def upload_nit_pdf(
    tender_db_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Upload an official NIT / RFP PDF to extract page-cited EMD, Estimated Value, Eligibility & Documents."""
    tender = db.query(Tender).filter(Tender.id == tender_db_id).first()
    if not tender:
        raise HTTPException(status_code=404, detail="Tender not found")
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files (.pdf) are supported for NIT extraction.")

    pdf_bytes = await file.read()
    if len(pdf_bytes) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="PDF exceeds maximum allowed size of 15 MB.")

    try:
        doc = await process_uploaded_nit_pdf(
            db,
            tender=tender,
            filename=file.filename,
            pdf_bytes=pdf_bytes,
            user_id=current_user.id,
        )
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not parse PDF: {exc}")

    return UploadedPdfOut(
        id=doc.id,
        tender_db_id=doc.tender_db_id,
        filename=doc.filename,
        page_count=doc.page_count,
        provider=doc.provider,
        extracted=json.loads(doc.extracted_json) if doc.extracted_json else {},
        created_at=doc.created_at,
    )
