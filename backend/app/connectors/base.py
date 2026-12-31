import hashlib
import re
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Dict, List, Optional


INDIAN_STATES = [
    "Andhra Pradesh",
    "Arunachal Pradesh",
    "Assam",
    "Bihar",
    "Chhattisgarh",
    "Goa",
    "Gujarat",
    "Haryana",
    "Himachal Pradesh",
    "Jharkhand",
    "Karnataka",
    "Kerala",
    "Madhya Pradesh",
    "Maharashtra",
    "Manipur",
    "Meghalaya",
    "Mizoram",
    "Nagaland",
    "Odisha",
    "Punjab",
    "Rajasthan",
    "Sikkim",
    "Tamil Nadu",
    "Telangana",
    "Tripura",
    "Uttar Pradesh",
    "Uttarakhand",
    "West Bengal",
    "Delhi",
    "Jammu and Kashmir",
    "Ladakh",
    "Puducherry",
    "Chandigarh",
]

STATE_ALIASES = {
    "orissa": "Odisha",
    "wbadmip": "West Bengal",
    "wb": "West Bengal",
    "tamilnadu": "Tamil Nadu",
    "tn": "Tamil Nadu",
    "chennai": "Tamil Nadu",
    "madurai": "Tamil Nadu",
    "thanjavur": "Tamil Nadu",
    "coimbatore": "Tamil Nadu",
    "tiruvannamalai": "Tamil Nadu",
    "thiruvannamalai": "Tamil Nadu",
    "karur": "Tamil Nadu",
    "cuddalore": "Tamil Nadu",
    "dindigul": "Tamil Nadu",
    "pudukottai": "Tamil Nadu",
    "guwahati": "Assam",
    "bhubaneswar": "Odisha",
    "kolkata": "West Bengal",
    "bankura": "West Bengal",
    "mumbai": "Maharashtra",
    "pune": "Maharashtra",
    "bengaluru": "Karnataka",
    "bangalore": "Karnataka",
    "hyderabad": "Telangana",
    "lucknow": "Uttar Pradesh",
    "jaipur": "Rajasthan",
    "bhopal": "Madhya Pradesh",
    "patna": "Bihar",
    "dehradun": "Uttarakhand",
    "ujs": "Uttarakhand",
    "shimla": "Himachal Pradesh",
    "thiruvananthapuram": "Kerala",
    "kochi": "Kerala",
    "aizawl": "Mizoram",
    "imphal": "Manipur",
    "shillong": "Meghalaya",
    "agartala": "Tripura",
    "kohima": "Nagaland",
    "gandhinagar": "Gujarat",
    "ahmedabad": "Gujarat",
    "amaravati": "Andhra Pradesh",
    "new delhi": "Delhi",
}


@dataclass
class NormalizedTender:
    tender_id: str
    title: str
    organisation: str
    state: str
    sector: str
    tender_category: str
    source_code: str
    source_name: str
    source_url: str
    reference_number: Optional[str] = None
    description: Optional[str] = None
    notice_html: Optional[str] = None
    department: Optional[str] = None
    district: Optional[str] = None
    location: Optional[str] = None
    procurement_method: Optional[str] = None
    published_date: Optional[datetime] = None
    closing_date: Optional[datetime] = None
    estimated_value_inr: Optional[float] = None
    emd_amount_inr: Optional[float] = None
    tender_fee_inr: Optional[float] = None
    currency: str = "INR"
    status: Optional[str] = None
    has_corrigendum: bool = False
    corrigendum_notes: Optional[str] = None
    portal_search_hint: Optional[str] = None
    documents: List[Dict[str, str]] = field(default_factory=list)
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_address: Optional[str] = None
    last_verified_at: datetime = field(default_factory=datetime.utcnow)


def compute_dedup_hash(tender_id: str, reference_number: Optional[str], title: str, organisation: str) -> str:
    norm_title = re.sub(r"\W+", " ", title.lower()).strip()[:120]
    norm_org = re.sub(r"\W+", " ", organisation.lower()).strip()[:80]
    key = f"{(reference_number or tender_id).strip().lower()}|{norm_title}|{norm_org}"
    return hashlib.sha256(key.encode("utf-8")).hexdigest()


def infer_state(text: str, default: str = "Central / Pan-India") -> str:
    low = (text or "").lower()
    for state in INDIAN_STATES:
        if state.lower() in low:
            return state
    for alias, state in STATE_ALIASES.items():
        if re.search(rf"\b{re.escape(alias)}\b", low):
            return state
    return default


def infer_sector(text: str) -> str:
    low = (text or "").lower()
    rules = [
        ("Healthcare & Medical", ["health", "hospital", "medical", "tnmsc", "uchc", "clinic", "pharma", "mhc"]),
        ("Water & Sanitation", ["water", "sewage", "sewerage", "stp", "ugss", "irrigation", "wds", "watershed", "wbadmip", "flood", "drainage", "river"]),
        ("Transport & Highways", ["road", "highway", "bridge", "rail", "aero-link", "airport", "transport", "metro", "parking", "port"]),
        ("Urban Infrastructure", ["smart city", "citiis", "solid waste", "municipal", "streetlight", "housing", "tnhb", "cmda", "urban", "tufidco", "tuifs"]),
        ("Education & Schools", ["school", "classroom", "university", "college", "education", "cps", "cms", "chs", "chss", "cuhs"]),
        ("IT & e-Governance", ["software", "e-gov", "system integrator", "digital", "platform", "portal", "it ", "ocmms", "frs", "cyber", "cloud", "data"]),
        ("Energy & Power", ["solar", "power", "energy", "led ", "electricity", "substation", "transmission", "grid", "renewable"]),
        ("Environment & Forestry", ["coastal", "tnshore", "pollution", "tnpcb", "forest", "climate", "environment", "biodiversity"]),
        ("Industrial & Defence", ["defence", "aerospace", "industrial", "tidco", "fintech", "manufacturing", "corridor"]),
        ("Agriculture & Rural", ["seed", "agri", "rural", "crop", "livestock", "fisheries", "dairy"]),
        ("Finance, Audit & Advisory", ["audit", "investment", "pf trust", "company secretary", "financial", "insurance", "advisory", "marketing"]),
        ("Heritage & Public Works", ["temple", "hrce", "devotees", "pwd", "building", "construction"]),
    ]
    for sector, keywords in rules:
        if any(kw in low for kw in keywords):
            return sector
    return "Public Administration & General"


def infer_status(
    published_date: Optional[datetime],
    closing_date: Optional[datetime],
    reference_date: date,
    explicit_notice_type: Optional[str] = None,
    title: str = "",
) -> str:
    low_title = (title or "").lower()
    low_type = (explicit_notice_type or "").lower()
    if "cancel" in low_title or "cancelled" in low_type:
        return "cancelled"
    if "award" in low_type:
        return "awarded"
    if closing_date is not None:
        close_d = closing_date.date()
        delta = (close_d - reference_date).days
        if delta < 0:
            return "expired"
        if delta <= 7:
            return "closing_soon"
        return "active"
    return "active"


def strip_html(html_text: Optional[str]) -> str:
    if not html_text:
        return ""
    text = re.sub(r"<br\s*/?>", "\n", html_text, flags=re.I)
    text = re.sub(r"</p>|</div>|</tr>|</li>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"&nbsp;", " ", text)
    text = re.sub(r"&amp;", "&", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_inr_amount(text: str, label_patterns: List[str]) -> Optional[float]:
    """Extract an explicitly stated INR amount near a label (e.g., EMD / Estimated Cost / Tender Fee).
    Returns None if not explicitly found — never fabricates a number."""
    if not text:
        return None
    for pat in label_patterns:
        m = re.search(
            rf"(?:{pat})[^\n]{{0,50}}?(?:INR|Rs\.?|₹)\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(crore|cr\.?|lakh|lac|lakhs|thousand)?",
            text,
            flags=re.I,
        )
        if m:
            raw_num = float(m.group(1).replace(",", ""))
            unit = (m.group(2) or "").lower()
            if unit.startswith("cr"):
                return round(raw_num * 1e7, 2)
            if unit.startswith("la"):
                return round(raw_num * 1e5, 2)
            if unit.startswith("th"):
                return round(raw_num * 1e3, 2)
            return round(raw_num, 2)
    return None
