import logging
import re
from datetime import datetime
from typing import List, Optional
import httpx

from .base import (
    NormalizedTender,
    extract_inr_amount,
    infer_sector,
    infer_state,
    strip_html,
)

logger = logging.getLogger(__name__)

WORLDBANK_API_URL = "https://search.worldbank.org/api/v2/procnotices"

PROCUREMENT_GROUP_MAP = {
    "CW": "Works",
    "CS": "Consultancy",
    "GO": "Goods",
    "NC": "Non-Consulting Services",
}


def _parse_wb_date(date_str: Optional[str], time_str: Optional[str] = None) -> Optional[datetime]:
    if not date_str:
        return None
    s = date_str.strip()
    dt: Optional[datetime] = None
    for fmt in ("%d-%b-%Y", "%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%d"):
        try:
            dt = datetime.strptime(s, fmt)
            break
        except ValueError:
            continue
    if dt and time_str:
        m = re.match(r"(\d{1,2}):(\d{2})", time_str.strip())
        if m:
            h, mn = int(m.group(1)), int(m.group(2))
            if 0 <= h <= 23 and 0 <= mn <= 59:
                dt = dt.replace(hour=h, minute=mn)
    return dt


def _extract_portal_urls(notice_html: Optional[str]) -> List[dict]:
    docs: List[dict] = []
    if not notice_html:
        return docs
    urls = set(re.findall(r"https?://[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]+", notice_html))
    for u in sorted(urls):
        clean_u = u.rstrip(".,;)<")
        if any(domain in clean_u.lower() for domain in [".gov.in", ".nic.in", "eproc", "tender", "gem.gov"]):
            docs.append({"title": f"Referenced Official Agency Portal ({clean_u})", "url": clean_u, "type": "agency_portal"})
    return docs[:4]


async def fetch_worldbank_india_tenders(rows: int = 120) -> List[NormalizedTender]:
    """Fetch real Indian government procurement notices from the official World Bank Procurement Notices v2 API."""
    params = {
        "format": "json",
        "project_ctry_code": "IN",
        "rows": str(rows),
        "os": "0",
        "srt": "noticedate",
        "order": "desc",
    }

    tenders: List[NormalizedTender] = []
    async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
        resp = await client.get(
            WORLDBANK_API_URL,
            params=params,
            headers={"User-Agent": "TenderScopeAI/1.0 (+https://github.com/tenderscope-ai)"},
        )
        resp.raise_for_status()
        payload = resp.json()

    notices = payload.get("procnotices", [])
    if not isinstance(notices, list):
        return tenders

    now = datetime.utcnow()
    for item in notices:
        notice_id = (item.get("id") or "").strip()
        if not notice_id:
            continue

        notice_type = (item.get("notice_type") or "").strip()
        bid_desc = (item.get("bid_description") or "").strip()
        project_name = (item.get("project_name") or "").strip()
        title = bid_desc or project_name or f"India Public Procurement Notice {notice_id}"
        title = " ".join(title.split())

        org = (item.get("contact_organization") or "").strip()
        if not org:
            org = project_name or "Government of India Implementing Agency"

        notice_html = item.get("notice_text") or ""
        plain_text = strip_html(notice_html)

        combined_loc_text = f"{project_name} {org} {item.get('contact_address') or ''} {title} {plain_text[:400]}"
        state = infer_state(combined_loc_text, default="Central / Pan-India")
        district = (item.get("contact_city") or "").strip() or None
        location = f"{district}, {state}" if district and district.lower() != state.lower() else state

        pg_code = (item.get("procurement_group") or "").strip().upper()
        category = PROCUREMENT_GROUP_MAP.get(pg_code)
        if not category:
            if "consult" in title.lower() or "expression of interest" in notice_type.lower():
                category = "Consultancy"
            elif "supply" in title.lower() or "goods" in title.lower() or "procurement of" in title.lower():
                category = "Goods"
            elif "construction" in title.lower() or "excavation" in title.lower() or "works" in title.lower():
                category = "Works"
            else:
                category = "Services"

        sector = infer_sector(f"{title} {project_name} {org}")

        pub_dt = _parse_wb_date(item.get("noticedate")) or _parse_wb_date(item.get("submission_date"))
        close_dt = _parse_wb_date(item.get("submission_deadline_date"), item.get("submission_deadline_time"))

        # Extract INR amounts ONLY when explicitly written in notice text
        est_val = extract_inr_amount(plain_text, [r"estimated\s+cost", r"estimated\s+value", r"approximate\s+value", r"contract\s+value"])
        emd_val = extract_inr_amount(plain_text, [r"bid\s+security", r"earnest\s+money", r"\bEMD\b"])
        fee_val = extract_inr_amount(plain_text, [r"tender\s+fee", r"document\s+fee", r"cost\s+of\s+bidding\s+document"])

        detail_url = f"https://projects.worldbank.org/en/projects-operations/procurement-detail/{notice_id}"
        docs = [{"title": f"Official Procurement Notice ({notice_id})", "url": detail_url, "type": "official_notice"}]
        docs.extend(_extract_portal_urls(notice_html))

        has_corrigendum = any(k in (title + " " + notice_type).lower() for k in ["corrigendum", "addendum", "amendment", "extension"])

        tenders.append(
            NormalizedTender(
                tender_id=notice_id,
                reference_number=(item.get("bid_reference_no") or notice_id).strip(),
                title=title,
                description=plain_text[:2500] if plain_text else f"{notice_type} under {project_name}.",
                notice_html=notice_html[:12000] if notice_html else None,
                organisation=org[:250],
                department=project_name[:250] if project_name else None,
                state=state,
                district=district,
                location=location,
                sector=sector,
                tender_category=category,
                procurement_method=(item.get("procurement_method_name") or notice_type or "Open Tender")[:95],
                published_date=pub_dt,
                closing_date=close_dt,
                estimated_value_inr=est_val,
                emd_amount_inr=emd_val,
                tender_fee_inr=fee_val,
                currency="INR",
                status=None,  # computed centrally against REFERENCE_DATE
                has_corrigendum=has_corrigendum,
                corrigendum_notes="Notice indicates amendment/extension." if has_corrigendum else None,
                source_code="worldbank_india",
                source_name="World Bank India Public Procurement",
                source_url=detail_url,
                portal_search_hint=f"Official World Bank India Procurement Detail: {notice_id}",
                documents=docs,
                contact_name=(item.get("contact_name") or "").strip()[:190] or None,
                contact_email=(item.get("contact_email") or "").strip()[:190] or None,
                contact_phone=(item.get("contact_phone_no") or "").strip()[:95] or None,
                contact_address=(item.get("contact_address") or "").strip()[:400] or None,
                last_verified_at=now,
            )
        )

    logger.info("World Bank India connector fetched %d official notices", len(tenders))
    return tenders
