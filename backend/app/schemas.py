from datetime import datetime, date
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


# --- Auth Schemas ---
class UserRegister(BaseModel):
    email: str = Field(..., min_length=4, max_length=200)
    full_name: str = Field(..., min_length=2, max_length=160)
    password: str = Field(..., min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Tender Schemas ---
class DocumentLink(BaseModel):
    title: str
    url: str
    type: str = "portal"


class UploadedPdfOut(BaseModel):
    id: int
    tender_db_id: int
    filename: str
    page_count: int
    provider: str
    extracted: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class TenderBase(BaseModel):
    id: int
    tender_id: str
    reference_number: Optional[str] = None
    title: str
    description: Optional[str] = None
    organisation: str
    department: Optional[str] = None
    state: str
    district: Optional[str] = None
    location: Optional[str] = None
    sector: str
    tender_category: str
    procurement_method: Optional[str] = None
    published_date: Optional[datetime] = None
    closing_date: Optional[datetime] = None
    estimated_value_inr: Optional[float] = None
    emd_amount_inr: Optional[float] = None
    tender_fee_inr: Optional[float] = None
    currency: str = "INR"
    status: str
    has_corrigendum: bool = False
    corrigendum_notes: Optional[str] = None
    source_code: str
    source_name: str
    source_url: str
    portal_search_hint: Optional[str] = None
    last_verified_at: datetime
    is_saved: bool = False
    saved_status: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class TenderDetail(TenderBase):
    notice_html: Optional[str] = None
    documents: List[DocumentLink] = Field(default_factory=list)
    uploaded_pdfs: List[UploadedPdfOut] = Field(default_factory=list)
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_address: Optional[str] = None


class TenderListResponse(BaseModel):
    items: List[TenderBase]
    total: int
    page: int
    page_size: int
    total_pages: int
    reference_date: date


class FilterFacets(BaseModel):
    states: List[str]
    districts: List[str]
    departments: List[str]
    organisations: List[str]
    sectors: List[str]
    categories: List[str]
    statuses: List[str]
    sources: List[Dict[str, str]]


class DataSourceOut(BaseModel):
    id: int
    code: str
    name: str
    portal_url: str
    category: str
    integration_mode: str
    status: str
    robots_policy: Optional[str] = None
    coverage_notes: Optional[str] = None
    last_synced_at: Optional[datetime] = None
    last_verified_at: Optional[datetime] = None
    record_count: int

    model_config = ConfigDict(from_attributes=True)


class SyncRunOut(BaseModel):
    id: int
    source_code: str
    trigger_type: str = "manual"
    started_at: datetime
    finished_at: Optional[datetime] = None
    status: str
    fetched_count: int
    inserted_count: int
    updated_count: int
    deduplicated_count: int
    message: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ImportResultOut(BaseModel):
    filename: str
    source_code: str
    total_rows: int
    inserted: int
    updated: int
    deduplicated: int
    skipped_invalid: int
    errors: List[str] = Field(default_factory=list)


class DashboardOverview(BaseModel):
    reference_date: date
    last_synced_at: Optional[datetime] = None
    total_tenders: int
    total_active_tenders: int
    newly_published_7d: int
    closing_today: int
    closing_within_7_days: int
    verified_total_value_inr: Optional[float] = None
    verified_value_count: int = 0
    activity_series: List[Dict[str, Any]]
    state_distribution: List[Dict[str, Any]]
    sector_distribution: List[Dict[str, Any]]
    recent_tenders: List[TenderBase]
    sources: List[DataSourceOut]


class AnalyticsResponse(BaseModel):
    reference_date: date
    published_over_time: List[Dict[str, Any]]
    by_state: List[Dict[str, Any]]
    by_sector: List[Dict[str, Any]]
    by_organisation: List[Dict[str, Any]]
    upcoming_deadlines: List[Dict[str, Any]]
    value_distribution: List[Dict[str, Any]]
    value_coverage_note: str


class TenderListCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: Optional[str] = Field(None, max_length=300)
    color: str = "#2563EB"


class TenderListOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    color: str
    item_count: int = 0
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SaveTenderRequest(BaseModel):
    tender_db_id: int
    list_id: Optional[int] = None
    application_status: str = "saved"
    notes: Optional[str] = None
    reminder_date: Optional[date] = None


class UpdateSavedTenderRequest(BaseModel):
    list_id: Optional[int] = None
    application_status: Optional[str] = None
    notes: Optional[str] = None
    reminder_date: Optional[date] = None


class SavedTenderOut(BaseModel):
    id: int
    tender_db_id: int
    list_id: Optional[int] = None
    list_name: Optional[str] = None
    application_status: str
    notes: Optional[str] = None
    reminder_date: Optional[date] = None
    created_at: datetime
    updated_at: datetime
    tender: TenderBase


class AlertRuleCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=140)
    keywords: str = Field(..., min_length=1, max_length=300)
    state: Optional[str] = None
    sector: Optional[str] = None
    category: Optional[str] = None
    max_emd_inr: Optional[float] = None
    frequency: str = "daily"


class AlertRuleUpdate(BaseModel):
    name: Optional[str] = None
    keywords: Optional[str] = None
    state: Optional[str] = None
    sector: Optional[str] = None
    category: Optional[str] = None
    max_emd_inr: Optional[float] = None
    is_active: Optional[bool] = None
    frequency: Optional[str] = None


class AlertRuleOut(BaseModel):
    id: int
    name: str
    keywords: str
    state: Optional[str] = None
    sector: Optional[str] = None
    category: Optional[str] = None
    max_emd_inr: Optional[float] = None
    is_active: bool
    frequency: str
    matching_count: int = 0
    created_at: datetime


class AlertNotificationOut(BaseModel):
    id: int
    alert_rule_id: int
    alert_name: str
    tender_db_id: int
    tender_id: str
    tender_title: str
    organisation: str
    state: str
    closing_date: Optional[datetime] = None
    is_read: bool
    created_at: datetime


class BusinessProfileUpdate(BaseModel):
    company_name: str
    sectors: str
    preferred_states: str
    capabilities: str
    annual_turnover_lakhs: float
    max_emd_budget_lakhs: float
    certifications: str


class BusinessProfileOut(BusinessProfileUpdate):
    id: int
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class AiTenderAnalysis(BaseModel):
    tender_db_id: int
    provider: str
    summary: str
    eligibility_requirements: List[str]
    important_deadlines: List[Dict[str, str]]
    financial_requirements: Dict[str, str]
    required_documents: List[str]
    technical_qualification_criteria: List[str]
    readiness_checklist: List[Dict[str, str]]
    unavailable_fields: List[str]
    citations: List[Dict[str, str]] = Field(default_factory=list)


class AiMatchScore(BaseModel):
    tender_db_id: int
    score: int
    verdict: str
    reasons: List[str]
    gaps: List[str]
    company_name: str


class AiChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    tender_db_id: Optional[int] = None


class AiChatResponse(BaseModel):
    answer: str
    provider: str
    tool_calls_used: List[str] = Field(default_factory=list)
    matched_tenders: List[TenderBase] = Field(default_factory=list)
    data_grounding_note: str
