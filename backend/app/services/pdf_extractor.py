import io
import json
import logging
import re
from typing import Any, Dict, List, Optional, Tuple
from pypdf import PdfReader
from sqlalchemy.orm import Session

from ..config import get_settings
from ..connectors.base import extract_inr_amount
from ..models import AiAnalysisCache, Tender, TenderDocument

logger = logging.getLogger(__name__)


def _extract_pages_from_pdf(pdf_bytes: bytes) -> List[Tuple[int, str]]:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages: List[Tuple[int, str]] = []
    for idx, page in enumerate(reader.pages, start=1):
        txt = (page.extract_text() or "").strip()
        pages.append((idx, txt))
    return pages


def _find_cited_clauses(pages: List[Tuple[int, str]], keywords: List[str], limit: int = 5) -> List[Dict[str, str]]:
    cited: List[Dict[str, str]] = []
    seen = set()
    for page_num, txt in pages:
        if not txt:
            continue
        chunks = re.split(r"(?<=[.!?])\s+|\n+", txt)
        for ch in chunks:
            clean = " ".join(ch.split()).strip()
            if len(clean) < 20 or len(clean) > 360:
                continue
            low = clean.lower()
            if any(k in low for k in keywords) and clean not in seen:
                seen.add(clean)
                cited.append({"page": f"Page {page_num}", "excerpt": clean})
                if len(cited) >= limit:
                    return cited
    return cited


def _extract_amount_with_page(
    pages: List[Tuple[int, str]], labels: List[str]
) -> Tuple[Optional[float], Optional[str]]:
    for page_num, txt in pages:
        amt = extract_inr_amount(txt, labels)
        if amt is not None:
            return amt, f"Page {page_num}"
    # Check explicit "NIL" / "Exempt" / "No EMD"
    for page_num, txt in pages:
        for pat in labels:
            if re.search(rf"(?:{pat})[^\n]{{0,40}}?\b(?:nil|exempt|not\s+applicable|rs\.?\s*0\b|₹\s*0\b)", txt, re.I):
                return 0.0, f"Page {page_num}"
    return None, None


async def process_uploaded_nit_pdf(
    db: Session,
    tender: Tender,
    filename: str,
    pdf_bytes: bytes,
    user_id: Optional[int] = None,
) -> TenderDocument:
    """Parse an official NIT/RFP PDF, extract structured fields with page citations, and enrich the Tender record."""
    pages = _extract_pages_from_pdf(pdf_bytes)
    full_text = "\n\n".join(f"[Page {p}]\n{t}" for p, t in pages if t)

    est_val, est_page = _extract_amount_with_page(
        pages, [r"estimated\s+cost", r"estimated\s+value", r"project\s+cost", r"put\s+to\s+tender"]
    )
    emd_val, emd_page = _extract_amount_with_page(
        pages, [r"\bEMD\b", r"earnest\s+money", r"bid\s+security"]
    )
    fee_val, fee_page = _extract_amount_with_page(
        pages, [r"tender\s+fee", r"document\s+fee", r"cost\s+of\s+tender", r"processing\s+fee"]
    )

    eligibility_citations = _find_cited_clauses(
        pages, ["turnover", "eligib", "qualif", "similar work", "experience", "net worth", "consortium"], limit=5
    )
    document_citations = _find_cited_clauses(
        pages, ["annexure", "certificate", "gst", "pan", "power of attorney", "affidavit", "boq", "checklist"], limit=5
    )
    deadline_citations = _find_cited_clauses(
        pages, ["pre-bid", "pre bid", "submission", "opening", "last date", "deadline", "clarification"], limit=4
    )
    msme_citations = _find_cited_clauses(pages, ["msme", "mse", "startup", "exemption", "udyam"], limit=3)

    provider = "TenderScope Grounded PDF Parser (Page-Cited)"
    extracted: Dict[str, Any] = {
        "estimated_value_inr": est_val,
        "estimated_value_page": est_page,
        "emd_amount_inr": emd_val,
        "emd_page": emd_page,
        "tender_fee_inr": fee_val,
        "tender_fee_page": fee_page,
        "eligibility_clauses": eligibility_citations,
        "required_documents": document_citations,
        "key_dates": deadline_citations,
        "msme_exemption_notes": msme_citations,
        "summary": (
            f"Parsed {len(pages)} page(s) of '{filename}'. "
            f"Extracted {len(eligibility_citations)} eligibility clause(s) and {len(document_citations)} document requirement(s)."
        ),
    }

    settings = get_settings()
    if settings.gemini_api_key and full_text.strip():
        try:
            from google import genai

            client = genai.Client(api_key=settings.gemini_api_key)
            prompt = f"""Extract structured procurement metadata ONLY from this official Indian tender PDF text (with [Page N] markers).
Never guess or invent numbers. Use null for missing numeric INR amounts.
Return strict JSON with keys:
summary (string),
estimated_value_inr (number or null),
emd_amount_inr (number or null),
tender_fee_inr (number or null),
eligibility_clauses (list of {{"page": "Page N", "excerpt": "..."}}),
required_documents (list of {{"page": "Page N", "excerpt": "..."}}),
msme_exemption_notes (list of {{"page": "Page N", "excerpt": "..."}}).

PDF Text:
{full_text[:18000]}
"""
            resp = client.models.generate_content(model=settings.gemini_model, contents=prompt)
            m = re.search(r"\{.*\}", (resp.text or ""), re.S)
            if m:
                parsed = json.loads(m.group(0))
                provider = f"Google Gemini PDF Extractor ({settings.gemini_model})"
                for k in ["summary", "eligibility_clauses", "required_documents", "msme_exemption_notes"]:
                    if parsed.get(k):
                        extracted[k] = parsed[k]
                for nk in ["estimated_value_inr", "emd_amount_inr", "tender_fee_inr"]:
                    if isinstance(parsed.get(nk), (int, float)):
                        extracted[nk] = float(parsed[nk])
        except Exception as exc:
            logger.warning("Gemini PDF extraction fallback: %s", exc)

    # Enrich the parent Tender with verified extracted financial values!
    updated_parent = False
    if extracted.get("estimated_value_inr") is not None:
        tender.estimated_value_inr = float(extracted["estimated_value_inr"])
        updated_parent = True
    if extracted.get("emd_amount_inr") is not None:
        tender.emd_amount_inr = float(extracted["emd_amount_inr"])
        updated_parent = True
    if extracted.get("tender_fee_inr") is not None:
        tender.tender_fee_inr = float(extracted["tender_fee_inr"])
        updated_parent = True

    doc = TenderDocument(
        tender_db_id=tender.id,
        uploaded_by_user_id=user_id,
        filename=filename[:250],
        page_count=len(pages),
        extracted_text=full_text[:40000],
        extracted_json=json.dumps(extracted),
        provider=provider,
    )
    db.add(doc)

    # Invalidate cached AI analysis so the newly parsed PDF immediately enriches AI tabs
    db.query(AiAnalysisCache).filter(AiAnalysisCache.tender_db_id == tender.id).delete()
    if updated_parent:
        db.add(tender)
    db.commit()
    db.refresh(doc)
    return doc
