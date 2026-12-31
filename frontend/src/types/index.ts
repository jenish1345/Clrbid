export interface User {
  id: number;
  email: string;
  full_name: string;
  role: string;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface DocumentLink {
  title: string;
  url: string;
  type: string;
}

export interface UploadedPdf {
  id: number;
  tender_db_id: number;
  filename: string;
  page_count: number;
  provider: string;
  extracted: {
    summary?: string;
    estimated_value_inr?: number | null;
    estimated_value_page?: string | null;
    emd_amount_inr?: number | null;
    emd_page?: string | null;
    tender_fee_inr?: number | null;
    tender_fee_page?: string | null;
    eligibility_clauses?: { page: string; excerpt: string }[];
    required_documents?: { page: string; excerpt: string }[];
    key_dates?: { page: string; excerpt: string }[];
    msme_exemption_notes?: { page: string; excerpt: string }[];
  };
  created_at: string;
}

export interface Tender {
  id: number;
  tender_id: string;
  reference_number?: string | null;
  title: string;
  description?: string | null;
  organisation: string;
  department?: string | null;
  state: string;
  district?: string | null;
  location?: string | null;
  sector: string;
  tender_category: string;
  procurement_method?: string | null;
  published_date?: string | null;
  closing_date?: string | null;
  estimated_value_inr?: number | null;
  emd_amount_inr?: number | null;
  tender_fee_inr?: number | null;
  currency: string;
  status: 'active' | 'closing_soon' | 'expired' | 'awarded' | 'cancelled' | 'corrigendum' | string;
  has_corrigendum: boolean;
  corrigendum_notes?: string | null;
  source_code: string;
  source_name: string;
  source_url: string;
  portal_search_hint?: string | null;
  last_verified_at: string;
  is_saved: boolean;
  saved_status?: string | null;
}

export interface TenderDetail extends Tender {
  notice_html?: string | null;
  documents: DocumentLink[];
  uploaded_pdfs: UploadedPdf[];
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  contact_address?: string | null;
}

export interface TenderListResponse {
  items: Tender[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  reference_date: string;
}

export interface FilterFacets {
  states: string[];
  districts: string[];
  departments: string[];
  organisations: string[];
  sectors: string[];
  categories: string[];
  statuses: string[];
  sources: { code: string; name: string; status: string }[];
}

export interface DataSource {
  id: number;
  code: string;
  name: string;
  portal_url: string;
  category: string;
  integration_mode: string;
  status: string;
  robots_policy?: string | null;
  coverage_notes?: string | null;
  last_synced_at?: string | null;
  last_verified_at?: string | null;
  record_count: number;
}

export interface SyncRun {
  id: number;
  source_code: string;
  trigger_type: string;
  started_at: string;
  finished_at?: string | null;
  status: string;
  fetched_count: number;
  inserted_count: number;
  updated_count: number;
  deduplicated_count: number;
  message?: string | null;
}

export interface ImportResult {
  filename: string;
  source_code: string;
  total_rows: number;
  inserted: number;
  updated: number;
  deduplicated: number;
  skipped_invalid: number;
  errors: string[];
}

export interface DashboardOverview {
  reference_date: string;
  last_synced_at?: string | null;
  total_tenders: number;
  total_active_tenders: number;
  newly_published_7d: number;
  closing_today: number;
  closing_within_7_days: number;
  verified_total_value_inr?: number | null;
  verified_value_count: number;
  activity_series: { date: string; iso: string; published: number }[];
  state_distribution: { state: string; count: number }[];
  sector_distribution: { sector: string; count: number }[];
  recent_tenders: Tender[];
  sources: DataSource[];
}

export interface AnalyticsResponse {
  reference_date: string;
  published_over_time: { date: string; iso: string; count: number }[];
  by_state: { state: string; count: number }[];
  by_sector: { sector: string; count: number }[];
  by_organisation: { organisation: string; full_name: string; count: number }[];
  upcoming_deadlines: { window: string; count: number }[];
  value_distribution: { range: string; count: number }[];
  value_coverage_note: string;
}

export interface TenderList {
  id: number;
  name: string;
  description?: string | null;
  color: string;
  item_count: number;
  created_at: string;
}

export interface SavedTender {
  id: number;
  tender_db_id: number;
  list_id?: number | null;
  list_name?: string | null;
  application_status: string;
  notes?: string | null;
  reminder_date?: string | null;
  created_at: string;
  updated_at: string;
  tender: Tender;
}

export interface AlertRule {
  id: number;
  name: string;
  keywords: string;
  state?: string | null;
  sector?: string | null;
  category?: string | null;
  max_emd_inr?: number | null;
  is_active: boolean;
  frequency: string;
  matching_count: number;
  created_at: string;
}

export interface AlertNotification {
  id: number;
  alert_rule_id: number;
  alert_name: string;
  tender_db_id: number;
  tender_id: string;
  tender_title: string;
  organisation: string;
  state: string;
  closing_date?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface BusinessProfile {
  id: number;
  company_name: string;
  sectors: string;
  preferred_states: string;
  capabilities: string;
  annual_turnover_lakhs: number;
  max_emd_budget_lakhs: number;
  certifications: string;
  updated_at: string;
}

export interface AiTenderAnalysis {
  tender_db_id: number;
  provider: string;
  summary: string;
  eligibility_requirements: string[];
  important_deadlines: { label: string; value: string }[];
  financial_requirements: {
    estimated_value: string;
    emd_requirement: string;
    tender_fee: string;
  };
  required_documents: string[];
  technical_qualification_criteria: string[];
  readiness_checklist: { step: string; detail: string; priority: string }[];
  unavailable_fields: string[];
  citations: { source: string; excerpt: string }[];
}

export interface AiMatchScore {
  tender_db_id: number;
  score: number;
  verdict: string;
  reasons: string[];
  gaps: string[];
  company_name: string;
}

export interface AiChatResponse {
  answer: string;
  provider: string;
  tool_calls_used: string[];
  matched_tenders: Tender[];
  data_grounding_note: string;
}
