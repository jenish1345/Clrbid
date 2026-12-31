import json
import logging
import re
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session

from ..config import get_settings
from ..connectors.base import strip_html
from ..models import AiAnalysisCache, BusinessProfile, SavedTender, Tender, TenderDocument
from .analytics import _serialize_tender_base

logger = logging.getLogger(__name__)


def _fmt_inr(val: Optional[float]) -> str:
    if val is None:
        return "Not disclosed in retrieved notice (upload official NIT PDF to extract)"
    if val == 0:
        return "₹0 (Exempt / Nil)"
    if val >= 1e7:
        return f"₹{val / 1e7:.2f} Crore (₹{val:,.0f})"
    if val >= 1e5:
        return f"₹{val / 1e5:.2f} Lakh (₹{val:,.0f})"
    return f"₹{val:,.0f}"


def _extract_sentences_matching(text: str, keywords: List[str], limit: int = 4) -> List[str]:
    if not text:
        return []
    sentences = re.split(r"(?<=[.!?])\s+|\n+", text)
    hits: List[str] = []
    seen = set()
    for s in sentences:
        clean = " ".join(s.split()).strip()
        if len(clean) < 18 or len(clean) > 360:
            continue
        low = clean.lower()
        if any(kw in low for kw in keywords) and clean not in seen:
            seen.add(clean)
            hits.append(clean)
            if len(hits) >= limit:
                break
    return hits


def _deterministic_analyze_tender(tender: Tender, uploaded_docs: List[TenderDocument]) -> Dict[str, Any]:
    raw_text = strip_html(tender.notice_html) if tender.notice_html else (tender.description or "")
    citations: List[Dict[str, str]] = []
    pdf_eligibility: List[str] = []
    pdf_docs: List[str] = []

    for doc in uploaded_docs:
        if doc.extracted_json:
            try:
                parsed = json.loads(doc.extracted_json)
                for c in parsed.get("eligibility_clauses", []):
                    pdf_eligibility.append(f"[{doc.filename} · {c.get('page', 'PDF')}] {c.get('excerpt', '')}")
                    citations.append({"source": f"{doc.filename} ({c.get('page', 'PDF')})", "excerpt": c.get("excerpt", "")})
                for c in parsed.get("required_documents", []):
                    pdf_docs.append(f"[{doc.filename} · {c.get('page', 'PDF')}] {c.get('excerpt', '')}")
                    citations.append({"source": f"{doc.filename} ({c.get('page', 'PDF')})", "excerpt": c.get("excerpt", "")})
                for c in parsed.get("msme_exemption_notes", []):
                    citations.append({"source": f"{doc.filename} ({c.get('page', 'PDF')})", "excerpt": c.get("excerpt", "")})
            except Exception:
                pass
        if doc.extracted_text:
            raw_text = f"{raw_text}\n\n{doc.extracted_text}"

    unavailable: List[str] = []
    if tender.estimated_value_inr is None:
        unavailable.append("Estimated tender value (not disclosed in public feed — upload NIT PDF to extract)")
    if tender.emd_amount_inr is None:
        unavailable.append("Exact EMD / Bid Security amount (upload official NIT PDF to extract)")
    if tender.tender_fee_inr is None:
        unavailable.append("Tender document fee (verify on official portal or upload NIT PDF)")

    pub_str = tender.published_date.strftime("%d %b %Y, %I:%M %p") if tender.published_date else "Not disclosed"
    close_str = tender.closing_date.strftime("%d %b %Y, %I:%M %p") if tender.closing_date else "Not disclosed"

    summary = (
        f"{tender.organisation} ({tender.state}) has published an official {tender.procurement_method or 'procurement'} "
        f"under {tender.tender_category} ({tender.sector}): \"{tender.title}\". "
        f"Published on {pub_str}, with bid submission closing on {close_str}. "
        f"Current status as of 31 Dec 2026: {tender.status.replace('_', ' ').title()}."
    )
    if uploaded_docs:
        summary += f" Enriched with {len(uploaded_docs)} uploaded official NIT/RFP PDF document(s)."

    eligibility = pdf_eligibility or _extract_sentences_matching(
        raw_text,
        ["eligib", "qualif", "experience", "turnover", "bidders", "criteria", "registered", "consultant", "firm"],
        limit=4,
    )
    if not eligibility:
        eligibility = [
            f"Detailed bidder eligibility criteria are not embedded in the public summary feed for {tender.source_name}. "
            f"Upload the official NIT/RFP PDF in the 'NIT PDF Extractor' tab or inspect {tender.source_url}."
        ]
        unavailable.append("Full technical/financial eligibility clauses (upload official NIT PDF)")

    tech_criteria = _extract_sentences_matching(
        raw_text,
        ["technical", "similar work", "dpr", "pmc", "feasibility", "iso", "nabl", "audit", "evaluation", "qcbs", "lcs", "rfp"],
        limit=4,
    )
    if not tech_criteria:
        tech_criteria = [
            f"Category: {tender.tender_category} | Method: {tender.procurement_method or 'Open Tender'}. "
            "Check official RFP/NIT for exact scoring matrix (e.g., QCBS/LCS/L1) and past project thresholds."
        ]

    required_docs = pdf_docs or _extract_sentences_matching(
        raw_text,
        ["document", "certificate", "gst", "pan", "dsc", "digital signature", "boq", "bid security", "eoi", "proposal"],
        limit=4,
    )
    if not required_docs:
        required_docs = [
            "Official NIT / RFP document from source portal (not attached in public summary feed).",
            "Standard Indian e-Procurement prerequisites typically require Class-3 DSC, PAN/GST registration, and technical/financial bids as specified in the official NIT.",
        ]

    deadlines = [
        {"label": "Publication Date", "value": pub_str},
        {"label": "Bid Submission Closing Date", "value": close_str},
        {"label": "Last Verified by TenderScope", "value": tender.last_verified_at.strftime("%d %b %Y, %H:%M UTC")},
    ]

    financials = {
        "estimated_value": _fmt_inr(tender.estimated_value_inr),
        "emd_requirement": _fmt_inr(tender.emd_amount_inr),
        "tender_fee": _fmt_inr(tender.tender_fee_inr),
    }

    checklist = [
        {
            "step": "Download & attach official NIT / RFP PDF",
            "detail": tender.portal_search_hint or f"Open official notice at {tender.source_url}",
            "priority": "High",
        },
        {
            "step": "Verify EMD, Tender Fee & MSME exemption rules",
            "detail": financials["emd_requirement"],
            "priority": "High",
        },
        {
            "step": "Validate portal registration & Class-3 DSC",
            "detail": f"Confirm active bidder registration on {tender.source_name}",
            "priority": "Medium",
        },
        {
            "step": "Check for corrigenda before deadline",
            "detail": f"Re-verify portal 48 hours prior to {close_str}",
            "priority": "Medium",
        },
        {
            "step": "Compile technical & financial proposal package",
            "detail": f"Align credentials with {tender.sector} / {tender.tender_category} requirements",
            "priority": "High",
        },
    ]

    return {
        "tender_db_id": tender.id,
        "provider": (
            "TenderScope Grounded PDF + Notice Extractor"
            if uploaded_docs
            else "TenderScope Grounded Extractor (Zero-Hallucination)"
        ),
        "summary": summary,
        "eligibility_requirements": eligibility,
        "important_deadlines": deadlines,
        "financial_requirements": financials,
        "required_documents": required_docs,
        "technical_qualification_criteria": tech_criteria,
        "readiness_checklist": checklist,
        "unavailable_fields": unavailable,
        "citations": citations[:8],
    }


async def analyze_tender(db: Session, tender: Tender, force_refresh: bool = False) -> Dict[str, Any]:
    if not force_refresh:
        cached = db.query(AiAnalysisCache).filter(AiAnalysisCache.tender_db_id == tender.id).first()
        if cached:
            try:
                return json.loads(cached.analysis_json)
            except Exception:
                pass

    uploaded_docs = (
        db.query(TenderDocument)
        .filter(TenderDocument.tender_db_id == tender.id)
        .order_by(desc(TenderDocument.created_at))
        .all()
    )
    base = _deterministic_analyze_tender(tender, uploaded_docs)
    settings = get_settings()

    if settings.gemini_api_key:
        try:
            from google import genai

            client = genai.Client(api_key=settings.gemini_api_key)
            raw_text = strip_html(tender.notice_html) if tender.notice_html else (tender.description or "")
            pdf_snippet = "\n\n".join(d.extracted_text[:6000] for d in uploaded_docs if d.extracted_text)
            prompt = f"""You are TenderScope AI, an enterprise Indian government procurement analyst.
Analyze ONLY the retrieved tender data below. NEVER invent values, EMD amounts, eligibility thresholds, or documents that are not present. If a detail is unavailable, explicitly say so.

Tender ID: {tender.tender_id}
Title: {tender.title}
Organisation: {tender.organisation}
State / Location: {tender.state} / {tender.location}
Category / Sector: {tender.tender_category} / {tender.sector}
Published: {tender.published_date} | Closing: {tender.closing_date}
Estimated Value INR: {tender.estimated_value_inr} | EMD INR: {tender.emd_amount_inr} | Fee INR: {tender.tender_fee_inr}
Notice Text:
{raw_text[:4000]}
Uploaded NIT PDF Excerpts:
{pdf_snippet[:8000]}

Return strict JSON with keys:
summary (string), eligibility_requirements (list[str]), required_documents (list[str]),
technical_qualification_criteria (list[str]), unavailable_fields (list[str]).
"""
            resp = client.models.generate_content(model=settings.gemini_model, contents=prompt)
            m = re.search(r"\{.*\}", (resp.text or ""), re.S)
            if m:
                parsed = json.loads(m.group(0))
                base["provider"] = f"Google Gemini ({settings.gemini_model})"
                for key in ["summary", "eligibility_requirements", "required_documents", "technical_qualification_criteria", "unavailable_fields"]:
                    if key in parsed and parsed[key]:
                        base[key] = parsed[key]
        except Exception as exc:
            logger.warning("Gemini analysis fallback triggered: %s", exc)

    existing = db.query(AiAnalysisCache).filter(AiAnalysisCache.tender_db_id == tender.id).first()
    if existing:
        existing.provider = base["provider"]
        existing.analysis_json = json.dumps(base)
    else:
        db.add(AiAnalysisCache(tender_db_id=tender.id, provider=base["provider"], analysis_json=json.dumps(base)))
    db.commit()
    return base


def compute_match_score(db: Session, tender: Tender, user_id: int) -> Dict[str, Any]:
    profile = db.query(BusinessProfile).filter(BusinessProfile.user_id == user_id).first()
    if not profile:
        profile = BusinessProfile(user_id=user_id)
        db.add(profile)
        db.commit()
        db.refresh(profile)

    score = 20
    reasons: List[str] = []
    gaps: List[str] = []

    profile_states = [s.strip().lower() for s in profile.preferred_states.split(",") if s.strip()]
    if tender.state.lower() in profile_states or tender.state == "Central / Pan-India":
        score += 22
        reasons.append(f"Geography aligned: {tender.state} is in your preferred states.")
    else:
        gaps.append(f"Location ({tender.state}) is outside your preferred states list.")

    profile_sectors = [s.strip().lower() for s in profile.sectors.split(",") if s.strip()]
    tender_sec_low = tender.sector.lower()
    if any(ps in tender_sec_low or tender_sec_low in ps for ps in profile_sectors):
        score += 25
        reasons.append(f"Sector alignment: {tender.sector} matches your target sectors.")
    else:
        gaps.append(f"Sector ({tender.sector}) is not explicitly listed in your company profile.")

    cap_tokens = [c.strip().lower() for c in profile.capabilities.split(",") if len(c.strip()) >= 3]
    corpus = f"{tender.title} {tender.description or ''} {tender.tender_category}".lower()
    matched_caps = [c for c in cap_tokens if c in corpus]
    if matched_caps:
        score += min(25, 10 + len(matched_caps) * 5)
        reasons.append(f"Capability overlap ({len(matched_caps)}): {', '.join(matched_caps[:4])}.")
    else:
        gaps.append("No direct capability keywords matched in the public tender title/summary.")

    if tender.status in {"active", "closing_soon"}:
        score += 8
        reasons.append(f"Currently open for submission ({tender.status.replace('_', ' ')}).")
    else:
        score -= 15
        gaps.append(f"Tender status is '{tender.status}' (not actively accepting new bids).")

    if tender.emd_amount_inr is not None:
        max_emd_inr = profile.max_emd_budget_lakhs * 100_000
        if tender.emd_amount_inr <= max_emd_inr:
            reasons.append(f"EMD ({_fmt_inr(tender.emd_amount_inr)}) fits within your ₹{profile.max_emd_budget_lakhs:.0f}L budget.")
        else:
            score -= 10
            gaps.append(f"EMD ({_fmt_inr(tender.emd_amount_inr)}) exceeds your configured ₹{profile.max_emd_budget_lakhs:.0f}L budget.")
    else:
        gaps.append("EMD amount is not disclosed in public feed; upload official NIT PDF to verify.")

    score = max(0, min(100, score))
    verdict = "Strong Match" if score >= 75 else "Moderate Match" if score >= 55 else "Partial Match" if score >= 35 else "Low Match"

    return {
        "tender_db_id": tender.id,
        "score": score,
        "verdict": verdict,
        "reasons": reasons,
        "gaps": gaps,
        "company_name": profile.company_name,
    }


# --- Tool-Calling Functions (Executed strictly in SQL) ---
def _tool_search_tenders_sql(
    db: Session,
    keywords: Optional[List[str]] = None,
    state: Optional[str] = None,
    closing_within_days: Optional[int] = None,
    max_value_inr: Optional[float] = None,
    zero_emd_only: bool = False,
    limit: int = 8,
) -> tuple[int, List[Tender]]:
    settings = get_settings()
    ref_date = settings.reference_date
    q = db.query(Tender)

    if state:
        q = q.filter(Tender.state.ilike(f"%{state}%"))
    if closing_within_days is not None:
        q = q.filter(
            Tender.status.in_(["active", "closing_soon"]),
            Tender.closing_date >= datetime.combine(ref_date, datetime.min.time()),
            Tender.closing_date <= datetime.combine(ref_date + timedelta(days=closing_within_days), datetime.max.time()),
        )
    if max_value_inr is not None:
        q = q.filter(Tender.estimated_value_inr.isnot(None), Tender.estimated_value_inr <= max_value_inr)
    if zero_emd_only:
        q = q.filter(Tender.emd_amount_inr == 0)
    if keywords:
        conds = []
        for kw in keywords:
            like = f"%{kw}%"
            conds.extend(
                [
                    Tender.title.ilike(like),
                    Tender.organisation.ilike(like),
                    Tender.department.ilike(like),
                    Tender.sector.ilike(like),
                    Tender.tender_category.ilike(like),
                    Tender.location.ilike(like),
                    Tender.description.ilike(like),
                ]
            )
        q = q.filter(or_(*conds))

    total = q.count()
    items = q.order_by(asc(Tender.closing_date), desc(Tender.published_date)).limit(limit).all()
    return total, items


async def answer_ai_chat(
    db: Session,
    message: str,
    user_id: int,
    tender_db_id: Optional[int] = None,
) -> Dict[str, Any]:
    settings = get_settings()
    ref_date = settings.reference_date
    low = message.lower()
    tool_calls_used: List[str] = []

    saved_map = {
        s.tender_db_id: s for s in db.query(SavedTender).filter(SavedTender.user_id == user_id).all()
    }

    # Tool 1: Single-tender deep Q&A
    if tender_db_id is not None:
        tender = db.query(Tender).filter(Tender.id == tender_db_id).first()
        if tender:
            tool_calls_used.append(f"get_tender_analysis(id={tender_db_id})")
            analysis = await analyze_tender(db, tender)
            if "document" in low:
                answer = f"Required documents for **{tender.title}** (`{tender.tender_id}`):\n\n" + "\n".join(
                    f"- {d}" for d in analysis["required_documents"]
                )
            elif any(k in low for k in ["emd", "fee", "cost", "value"]):
                fin = analysis["financial_requirements"]
                answer = (
                    f"Financial details for **{tender.title}** (`{tender.tender_id}`):\n"
                    f"- **Estimated Value**: {fin['estimated_value']}\n"
                    f"- **EMD**: {fin['emd_requirement']}\n"
                    f"- **Tender Fee**: {fin['tender_fee']}"
                )
            elif any(k in low for k in ["eligib", "qualif"]):
                answer = f"Eligibility & qualification details for **{tender.title}**:\n\n" + "\n".join(
                    f"- {e}" for e in analysis["eligibility_requirements"]
                )
            else:
                answer = (
                    f"**Summary of `{tender.tender_id}`**:\n{analysis['summary']}\n\n"
                    f"**Key Deadlines**: "
                    + " | ".join(f"{d['label']}: {d['value']}" for d in analysis["important_deadlines"][:2])
                )
            return {
                "answer": answer,
                "provider": analysis["provider"],
                "tool_calls_used": tool_calls_used,
                "matched_tenders": [_serialize_tender_base(tender, saved_map)],
                "data_grounding_note": "Strictly grounded in retrieved tender metadata & uploaded NIT PDFs.",
            }

    # Parse structured query parameters via SQL-safe tool extraction
    states_in_db = [r[0] for r in db.query(Tender.state).distinct().all() if r[0]]
    detected_state = next((st for st in states_in_db if st.lower() in low), None)

    closing_days: Optional[int] = None
    if any(k in low for k in ["closing this week", "closing soon", "next 7 days", "this week", "urgent"]):
        closing_days = 7
    elif "closing today" in low:
        closing_days = 0

    zero_emd = any(k in low for k in ["no emd", "zero emd", "without emd", "emd exempt"])

    max_val: Optional[float] = None
    val_m = re.search(r"(?:under|below|less than)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(lakh|lac|crore|cr)", low)
    if val_m:
        num = float(val_m.group(1))
        max_val = num * 1e7 if val_m.group(2).startswith("cr") else num * 1e5

    # Extract meaningful free-text keywords (works for ANY query like "TIDCO", "CITIIS 2.0", "Thanjavur", "Aerospace", etc.)
    stop_words = {
        "which", "tenders", "tender", "are", "closing", "this", "week", "find", "show", "me", "all",
        "in", "the", "of", "for", "and", "or", "with", "no", "zero", "emd", "under", "below", "less",
        "than", "lakh", "lakhs", "crore", "rs", "inr", "what", "compare", "between", "active", "today",
        "open", "government", "india", "related", "have", "any", "list", "top", "give", "funded",
    }
    if detected_state:
        stop_words.update(detected_state.lower().split())

    raw_tokens = re.findall(r"[a-zA-Z0-9._-]{2,}", low)
    free_kws = [tok for tok in raw_tokens if tok not in stop_words and not tok.isdigit()]

    # Expand well-known synonyms for better SQL recall
    synonym_map = {
        "construction": ["construction", "civil", "works", "building", "excavation", "road", "parking"],
        "it": ["e-gov", "software", "platform", "system integrator", "digital", "ocmms", "speed", "frs"],
        "healthcare": ["health", "hospital", "medical", "tnmsc", "uchc", "mhc"],
        "consultancy": ["consult", "advisory", "dpr", "pmc", "feasibility"],
    }
    expanded_kws: List[str] = []
    for kw in free_kws[:4]:
        if kw in synonym_map:
            expanded_kws.extend(synonym_map[kw])
        else:
            expanded_kws.append(kw)

    tool_sig = (
        f"search_tenders_sql(state={detected_state!r}, closing_within_days={closing_days}, "
        f"max_value_inr={max_val}, zero_emd={zero_emd}, keywords={expanded_kws[:4]})"
    )
    tool_calls_used.append(tool_sig)

    total_matches, top = _tool_search_tenders_sql(
        db,
        keywords=expanded_kws or None,
        state=detected_state,
        closing_within_days=closing_days,
        max_value_inr=max_val,
        zero_emd_only=zero_emd,
        limit=8,
    )

    if zero_emd and total_matches == 0:
        answer = (
            "None of the currently retrieved tenders explicitly declare **₹0 / No EMD** in public metadata. "
            "Upload an official NIT PDF inside any tender's detail drawer to extract EMD and MSME exemption clauses with page citations."
        )
    elif max_val is not None and total_matches == 0:
        answer = (
            f"No retrieved tenders have a **verified public estimated value under {_fmt_inr(max_val)}**. "
            "Most Indian portal feeds omit estimated values outside the NIT PDF; TenderScope AI never fabricates values."
        )
    elif total_matches == 0:
        answer = (
            f"No retrieved tenders matched your query (`{tool_sig}`). "
            "Try broader keywords or import additional portal exports in Settings."
        )
    elif "compare" in low and len(top) >= 2:
        tool_calls_used.append(f"compare_tenders(ids={[t.tender_id for t in top[:3]]})")
        lines = [f"Side-by-side comparison of top **{min(3, len(top))}** matching tenders:"]
        for t in top[:3]:
            lines.append(
                f"- **`{t.tender_id}`** ({t.organisation}, {t.state}): {t.title[:95]} | "
                f"Pub: {t.published_date.strftime('%d %b %Y') if t.published_date else 'N/A'} | "
                f"Closes: {t.closing_date.strftime('%d %b %Y') if t.closing_date else 'N/A'} | "
                f"Value: {_fmt_inr(t.estimated_value_inr)}"
            )
        answer = "\n".join(lines)
    else:
        lines = [f"Found **{total_matches}** verified tender(s) via SQL search. Top {len(top)} results:"]
        for idx, t in enumerate(top, 1):
            close_s = t.closing_date.strftime("%d %b %Y") if t.closing_date else "Closing date N/A"
            lines.append(
                f"{idx}. **{t.title[:110]}** (`{t.tender_id}`) — {t.organisation} ({t.state}) · Closes: {close_s}"
            )
        answer = "\n".join(lines)

    provider = "TenderScope SQL Tool-Calling Engine"
    if settings.gemini_api_key and top:
        try:
            from google import genai

            client = genai.Client(api_key=settings.gemini_api_key)
            ctx = [
                {
                    "tender_id": t.tender_id,
                    "title": t.title,
                    "organisation": t.organisation,
                    "state": t.state,
                    "sector": t.sector,
                    "published_date": str(t.published_date),
                    "closing_date": str(t.closing_date),
                    "status": t.status,
                    "estimated_value_inr": t.estimated_value_inr,
                    "emd_amount_inr": t.emd_amount_inr,
                    "source": t.source_name,
                }
                for t in top
            ]
            prompt = (
                f"Reference date: {ref_date.isoformat()}. User question: {message}\n"
                f"SQL tool `{tool_sig}` returned {total_matches} total matches (showing top {len(top)} below).\n"
                "Synthesise a concise, executive answer grounded strictly in these records. Never invent missing fields.\n"
                f"{json.dumps(ctx, indent=2)}"
            )
            resp = client.models.generate_content(model=settings.gemini_model, contents=prompt)
            if resp.text:
                answer = resp.text.strip()
                provider = f"Google Gemini Tool-Calling ({settings.gemini_model})"
        except Exception as exc:
            logger.warning("Gemini chat fallback triggered: %s", exc)

    total_db = db.query(Tender).count()
    return {
        "answer": answer,
        "provider": provider,
        "tool_calls_used": tool_calls_used,
        "matched_tenders": [_serialize_tender_base(t, saved_map) for t in top],
        "data_grounding_note": f"Grounded via SQL query over {total_db} verified tenders as of {ref_date.strftime('%d %b %Y')}.",
    }
