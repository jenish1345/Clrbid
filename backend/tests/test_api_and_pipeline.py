from datetime import date, datetime
import io

from app.connectors.base import compute_dedup_hash, extract_inr_amount, infer_status
from app.connectors.tntenders_verified import fetch_verified_tn_tenders
from app.services.ingestion import upsert_normalized_tenders


def _build_minimal_pdf(text: str) -> bytes:
    """Create a valid 1-page PDF in memory with readable text for pypdf extraction tests."""
    safe = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT /F1 12 Tf 40 720 Td ({safe}) Tj ET".encode("latin-1")
    objs = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
        f"4 0 obj << /Length {len(stream)} >> stream\n".encode("latin-1") + stream + b"\nendstream endobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    ]
    out = io.BytesIO()
    out.write(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objs:
        offsets.append(out.tell())
        out.write(obj)
    xref_pos = out.tell()
    out.write(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("latin-1"))
    for off in offsets[1:]:
        out.write(f"{off:010d} 00000 n \n".encode("latin-1"))
    out.write(f"trailer << /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF".encode("latin-1"))
    return out.getvalue()


def test_inr_extraction_and_null_vs_zero():
    assert extract_inr_amount("Estimated Cost: Rs. 2.5 Crore", [r"estimated\s+cost"]) == 25_000_000.0
    assert extract_inr_amount("EMD: ₹ 4.5 Lakh", [r"\bEMD\b"]) == 450_000.0
    assert extract_inr_amount("No financial figure mentioned here", [r"\bEMD\b"]) is None


def test_status_inference_against_reference_date():
    ref = date(2026, 12, 31)
    assert infer_status(datetime(2026, 12, 10), datetime(2027, 1, 20), ref) == "active"
    assert infer_status(datetime(2026, 12, 10), datetime(2027, 1, 4), ref) == "closing_soon"
    assert infer_status(datetime(2026, 12, 1), datetime(2026, 12, 20), ref) == "expired"
    assert infer_status(datetime(2026, 12, 1), datetime(2027, 1, 20), ref, explicit_notice_type="Contract Award") == "awarded"
    assert infer_status(datetime(2026, 12, 1), datetime(2027, 1, 20), ref, title="Tender Cancelled Notice") == "cancelled"


def test_deduplication_is_idempotent(db_session):
    h1 = compute_dedup_hash("2026_TIDCO_1", "REF/1", "Aero-Link Feasibility Study", "TIDCO")
    h2 = compute_dedup_hash("2026_TIDCO_1", "REF/1", "aero-link  feasibility study!", "tidco")
    assert h1 == h2

    # Re-ingesting the same 42 records must insert 0 new rows and update 42 existing rows
    ins, upd, dedup = upsert_normalized_tenders(db_session, "tntenders", fetch_verified_tn_tenders())
    assert ins == 0
    assert upd == 42


def test_dashboard_and_sql_analytics(client):
    ov = client.get("/api/dashboard/overview")
    assert ov.status_code == 200
    body = ov.json()
    assert body["total_tenders"] == 42
    assert body["total_active_tenders"] == 42
    assert body["verified_total_value_inr"] is None  # Strictly None when not disclosed

    an = client.get("/api/analytics?state=Tamil%20Nadu&only_active=true")
    assert an.status_code == 200
    an_body = an.json()
    assert an_body["by_state"][0]["state"] == "Tamil Nadu"
    assert an_body["by_state"][0]["count"] == 42


def test_multi_user_jwt_workspace_isolation(client):
    # Register User A
    r_a = client.post(
        "/api/auth/register",
        json={"full_name": "Alice Analyst", "email": "alice@example.com", "password": "Password123"},
    )
    assert r_a.status_code == 200
    token_a = r_a.json()["access_token"]
    hdr_a = {"Authorization": f"Bearer {token_a}"}

    # Register User B
    r_b = client.post(
        "/api/auth/register",
        json={"full_name": "Bob Bidder", "email": "bob@example.com", "password": "Password123"},
    )
    assert r_b.status_code == 200
    token_b = r_b.json()["access_token"]
    hdr_b = {"Authorization": f"Bearer {token_b}"}

    # User A saves tender #1
    tenders = client.get("/api/tenders?page_size=2", headers=hdr_a).json()["items"]
    tid = tenders[0]["id"]
    save_r = client.post(
        "/api/workspace/saved",
        json={"tender_db_id": tid, "application_status": "preparing_bid", "notes": "Alice private note"},
        headers=hdr_a,
    )
    assert save_r.status_code == 200

    # User A sees 1 saved tender; User B sees 0 (strict multi-tenant isolation!)
    assert len(client.get("/api/workspace/saved", headers=hdr_a).json()) == 1
    assert len(client.get("/api/workspace/saved", headers=hdr_b).json()) == 0


def test_nit_pdf_upload_extracts_and_enriches_tender(client):
    tenders = client.get("/api/tenders?q=TIDCO").json()["items"]
    tid = tenders[0]["id"]

    pdf_bytes = _build_minimal_pdf(
        "Notice Inviting Tender. Estimated Cost: Rs. 4.50 Crore. EMD: Rs. 5 Lakh. "
        "Tender Fee: Rs. 15000. Eligibility: Minimum average annual turnover of Rs. 10 Crore in consultancy. "
        "MSME / Udyam registered firms are eligible for EMD exemption."
    )
    res = client.post(
        f"/api/tenders/{tid}/documents",
        files={"file": ("TIDCO_Official_NIT.pdf", pdf_bytes, "application/pdf")},
    )
    assert res.status_code == 200, res.text
    payload = res.json()
    assert payload["page_count"] == 1
    assert payload["extracted"]["estimated_value_inr"] == 45_000_000.0
    assert payload["extracted"]["emd_amount_inr"] == 500_000.0
    assert payload["extracted"]["tender_fee_inr"] == 15_000.0

    # Parent tender record is now enriched with verified financials!
    detail = client.get(f"/api/tenders/{tid}").json()
    assert detail["estimated_value_inr"] == 45_000_000.0
    assert detail["emd_amount_inr"] == 500_000.0
    assert len(detail["uploaded_pdfs"]) == 1


def test_portal_csv_importer_and_deduplication(client):
    csv_content = (
        "Tender ID,Tender Title,Organisation,State,Published Date,Closing Date,Estimated Value\n"
        "2026_CPPP_900001_1,Consultancy for Digital Twin Smart Grid,Ministry of Power,Delhi,2026-12-29,2027-01-25,7500000\n"
    ).encode("utf-8")

    res1 = client.post(
        "/api/sources/import",
        data={"source_code": "cppp"},
        files={"file": ("cppp_export.csv", csv_content, "text/csv")},
    )
    assert res1.status_code == 200, res1.text
    assert res1.json()["inserted"] == 1

    # Re-importing same CSV updates instead of duplicating
    res2 = client.post(
        "/api/sources/import",
        data={"source_code": "cppp"},
        files={"file": ("cppp_export.csv", csv_content, "text/csv")},
    )
    assert res2.status_code == 200
    assert res2.json()["inserted"] == 0
    assert res2.json()["updated"] == 1


def test_ai_sql_tool_calling_and_exports(client):
    r1 = client.post("/api/ai/chat", json={"message": "Compare TIDCO tenders in Tamil Nadu"})
    assert r1.status_code == 200
    body = r1.json()
    assert len(body["tool_calls_used"]) >= 1
    assert len(body["matched_tenders"]) >= 2

    r2 = client.post("/api/ai/chat", json={"message": "Which tenders have no EMD?"})
    assert r2.status_code == 200
    assert len(r2.json()["matched_tenders"]) == 0

    rcsv = client.get("/api/tenders/export?fmt=csv")
    assert rcsv.status_code == 200 and b"Tender ID" in rcsv.content
    rxlsx = client.get("/api/tenders/export?fmt=xlsx")
    assert rxlsx.status_code == 200 and len(rxlsx.content) > 1000
