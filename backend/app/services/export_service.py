import csv
import io
from typing import List
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill

from ..models import Tender

EXPORT_HEADERS = [
    "Tender ID",
    "Reference Number",
    "Title",
    "Organisation",
    "Department",
    "State",
    "District",
    "Sector",
    "Category",
    "Status",
    "Published Date",
    "Closing Date",
    "Estimated Value (INR)",
    "EMD (INR)",
    "Source Portal",
    "Official Source URL",
    "Last Verified (UTC)",
]


def _tender_row(t: Tender) -> List:
    return [
        t.tender_id,
        t.reference_number or "",
        t.title,
        t.organisation,
        t.department or "",
        t.state,
        t.district or "",
        t.sector,
        t.tender_category,
        t.status,
        t.published_date.strftime("%Y-%m-%d %H:%M") if t.published_date else "",
        t.closing_date.strftime("%Y-%m-%d %H:%M") if t.closing_date else "",
        t.estimated_value_inr if t.estimated_value_inr is not None else "Not Disclosed",
        t.emd_amount_inr if t.emd_amount_inr is not None else "Not Disclosed",
        t.source_name,
        t.source_url,
        t.last_verified_at.strftime("%Y-%m-%d %H:%M"),
    ]


def export_tenders_csv(tenders: List[Tender]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(EXPORT_HEADERS)
    for t in tenders:
        writer.writerow(_tender_row(t))
    return buf.getvalue().encode("utf-8-sig")


def export_tenders_xlsx(tenders: List[Tender]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "TenderScope Export"

    header_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=10)

    ws.append(EXPORT_HEADERS)
    for col_idx in range(1, len(EXPORT_HEADERS) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font

    for t in tenders:
        ws.append(_tender_row(t))

    # Reasonable column widths
    widths = [24, 24, 52, 34, 28, 18, 18, 22, 16, 14, 18, 18, 20, 16, 28, 42, 20]
    for idx, w in enumerate(widths, 1):
        col_letter = ws.cell(row=1, column=idx).column_letter
        ws.column_dimensions[col_letter].width = w

    ws.freeze_panes = "A2"
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()
