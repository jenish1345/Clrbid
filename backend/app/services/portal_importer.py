import csv
import io
import json
from datetime import datetime
from typing import Any, Dict, List, Optional
from openpyxl import load_workbook
from sqlalchemy.orm import Session

from ..connectors.base import NormalizedTender, infer_sector, infer_state
from ..models import DataSource, SyncRun
from .ingestion import upsert_normalized_tenders

# Flexible column aliases for CSV/Excel/JSON exports from CPPP, GeM, tntenders.gov.in, and State NIC portals
FIELD_ALIASES = {
    "tender_id": ["tender_id", "tender id", "bid number", "bid no", "id", "nit no", "e-tender id"],
    "reference_number": ["reference_number", "ref no", "reference no", "tender reference number", "tender ref no"],
    "title": ["title", "tender title", "work description", "item description", "name of work", "description"],
    "organisation": ["organisation", "organization", "organisation chain", "ministry", "department", "agency", "buyer"],
    "department": ["department", "sub department", "division", "project"],
    "state": ["state", "location", "city"],
    "district": ["district", "city"],
    "sector": ["sector", "industry"],
    "tender_category": ["category", "tender_category", "product category", "tender category", "procurement type"],
    "published_date": ["published_date", "published date", "e-published date", "publish date", "notice date"],
    "closing_date": ["closing_date", "closing date", "bid submission end date", "bid end date", "due date", "submission deadline"],
    "estimated_value_inr": ["estimated_value_inr", "estimated value", "tender value", "tender value in ₹", "estimated cost"],
    "emd_amount_inr": ["emd_amount_inr", "emd", "emd amount", "bid security"],
    "tender_fee_inr": ["tender_fee_inr", "tender fee", "document fee"],
    "source_url": ["source_url", "url", "link", "portal link", "direct link"],
}


def _lookup(row: Dict[str, Any], field: str) -> Optional[Any]:
    lower_map = {str(k).strip().lower(): v for k, v in row.items() if k is not None}
    for alias in FIELD_ALIASES.get(field, [field]):
        if alias in lower_map and lower_map[alias] not in (None, "", "NA", "N/A", "Not Disclosed"):
            return lower_map[alias]
    return None


def _parse_date(val: Any) -> Optional[datetime]:
    if isinstance(val, datetime):
        return val
    if not val:
        return None
    s = str(val).strip()
    for fmt in (
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d %H:%M",
        "%Y-%m-%d",
        "%d-%b-%Y %I:%M %p",
        "%d-%b-%Y %H:%M",
        "%d-%b-%Y",
        "%d/%m/%Y %H:%M",
        "%d/%m/%Y",
        "%d-%m-%Y",
    ):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None


def _parse_float(val: Any) -> Optional[float]:
    if val is None:
        return None
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).replace(",", "").replace("₹", "").replace("Rs.", "").replace("INR", "").strip()
    try:
        return float(s)
    except ValueError:
        return None


def _parse_raw_rows(filename: str, content: bytes) -> List[Dict[str, Any]]:
    low = filename.lower()
    if low.endswith(".json"):
        data = json.loads(content.decode("utf-8-sig"))
        if isinstance(data, dict):
            for k in ("items", "tenders", "records", "data"):
                if isinstance(data.get(k), list):
                    return data[k]
            return [data]
        return data if isinstance(data, list) else []

    if low.endswith(".xlsx"):
        wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        ws = wb.active
        rows_iter = ws.iter_rows(values_only=True)
        headers = [str(h).strip() if h is not None else f"col_{i}" for i, h in enumerate(next(rows_iter, []))]
        out = []
        for r in rows_iter:
            if any(v is not None and str(v).strip() != "" for v in r):
                out.append({headers[i]: r[i] for i in range(min(len(headers), len(r)))})
        return out

    # Default: CSV
    text = content.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    return [dict(r) for r in reader if any(v and str(v).strip() for v in r.values())]


def import_portal_export(
    db: Session,
    filename: str,
    content: bytes,
    source_code: str = "tntenders",
) -> Dict[str, Any]:
    """Import human-verified CSV/Excel/JSON exports from CAPTCHA-gated official portals through the standard pipeline."""
    ds = db.query(DataSource).filter(DataSource.code == source_code).first()
    source_name = ds.name if ds else f"Imported Portal ({source_code})"
    default_url = ds.portal_url if ds else "https://eprocure.gov.in/"

    run = SyncRun(
        source_code=source_code,
        trigger_type="import",
        started_at=datetime.utcnow(),
        status="running",
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    raw_rows = _parse_raw_rows(filename, content)
    normalized: List[NormalizedTender] = []
    errors: List[str] = []
    skipped = 0

    for idx, row in enumerate(raw_rows, start=1):
        tid = _lookup(row, "tender_id")
        title = _lookup(row, "title")
        if not tid or not title:
            skipped += 1
            if len(errors) < 5:
                errors.append(f"Row {idx}: missing required 'tender_id' or 'title'.")
            continue

        org = str(_lookup(row, "organisation") or "Government Issuing Agency").strip()
        dept = _lookup(row, "department")
        raw_state = _lookup(row, "state")
        state = str(raw_state).strip() if raw_state else infer_state(f"{title} {org} {source_name}")
        district = _lookup(row, "district")
        sector = str(_lookup(row, "sector") or infer_sector(f"{title} {org}")).strip()
        cat = str(_lookup(row, "tender_category") or "Open Tender").strip()
        url = str(_lookup(row, "source_url") or default_url).strip()

        normalized.append(
            NormalizedTender(
                tender_id=str(tid).strip(),
                reference_number=str(_lookup(row, "reference_number") or tid).strip(),
                title=str(title).strip(),
                description=f"Imported from verified portal export '{filename}' ({source_name}).",
                organisation=org[:250],
                department=str(dept).strip()[:250] if dept else None,
                state=state,
                district=str(district).strip()[:115] if district else None,
                location=f"{district}, {state}" if district else state,
                sector=sector,
                tender_category=cat,
                procurement_method="Portal Export",
                published_date=_parse_date(_lookup(row, "published_date")),
                closing_date=_parse_date(_lookup(row, "closing_date")),
                estimated_value_inr=_parse_float(_lookup(row, "estimated_value_inr")),
                emd_amount_inr=_parse_float(_lookup(row, "emd_amount_inr")),
                tender_fee_inr=_parse_float(_lookup(row, "tender_fee_inr")),
                source_code=source_code,
                source_name=source_name,
                source_url=url,
                portal_search_hint=f"Verified portal import from {filename} (Tender ID: {tid})",
                documents=[{"title": f"Official Source ({source_name})", "url": url, "type": "portal"}],
                last_verified_at=datetime.utcnow(),
            )
        )

    ins, upd, dedup = upsert_normalized_tenders(db, source_code, normalized)
    run.fetched_count = len(raw_rows)
    run.inserted_count = ins
    run.updated_count = upd
    run.deduplicated_count = dedup
    run.status = "success"
    run.message = f"Portal export '{filename}': +{ins} inserted, ~{upd} updated, {dedup} deduplicated, {skipped} skipped."
    run.finished_at = datetime.utcnow()
    db.commit()

    return {
        "filename": filename,
        "source_code": source_code,
        "total_rows": len(raw_rows),
        "inserted": ins,
        "updated": upd,
        "deduplicated": dedup,
        "skipped_invalid": skipped,
        "errors": errors,
    }
