import type {
  AiChatResponse,
  AiMatchScore,
  AiTenderAnalysis,
  AlertNotification,
  AlertRule,
  AnalyticsResponse,
  AuthTokenResponse,
  BusinessProfile,
  DashboardOverview,
  DataSource,
  FilterFacets,
  ImportResult,
  SavedTender,
  SyncRun,
  TenderDetail,
  TenderList,
  TenderListResponse,
  UploadedPdf,
  User,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const TOKEN_KEY = 'tenderscope_jwt';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(init?.headers || {}),
    },
    ...init,
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) msg = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

async function uploadForm<T>(path: string, formData: FormData): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { ...authHeaders() },
    body: formData,
  });
  if (!res.ok) {
    let msg = `Upload failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) msg = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v));
    }
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const api = {
  // Auth
  getMe: () => request<User>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<AuthTokenResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (full_name: string, email: string, password: string) =>
    request<AuthTokenResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ full_name, email, password }),
    }),

  // Dashboard & Tenders
  getDashboardOverview: () => request<DashboardOverview>('/api/dashboard/overview'),
  getFacets: () => request<FilterFacets>('/api/tenders/facets'),
  listTenders: (params: Record<string, string | number | undefined | null>) =>
    request<TenderListResponse>(`/api/tenders${toQuery(params)}`),
  getTenderDetail: (id: number) => request<TenderDetail>(`/api/tenders/${id}`),
  uploadNitPdf: (tenderDbId: number, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return uploadForm<UploadedPdf>(`/api/tenders/${tenderDbId}/documents`, fd);
  },
  getExportUrl: (fmt: 'csv' | 'xlsx', params: Record<string, string | number | undefined | null>) =>
    `${API_BASE}/api/tenders/export${toQuery({ fmt, ...params })}`,

  // Analytics
  getAnalytics: (params: Record<string, string | boolean | undefined | null>) =>
    request<AnalyticsResponse>(`/api/analytics${toQuery(params)}`),

  // Sources & Import
  listSources: () => request<DataSource[]>('/api/sources'),
  triggerSync: (sourceCode?: string) =>
    request<SyncRun[]>(`/api/sources/sync${toQuery({ source_code: sourceCode })}`, { method: 'POST' }),
  importPortalFile: (file: File, sourceCode: string) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('source_code', sourceCode);
    return uploadForm<ImportResult>('/api/sources/import', fd);
  },
  listSyncRuns: () => request<SyncRun[]>('/api/sources/sync-runs'),
  getSchedulerStatus: () =>
    request<{ enabled: boolean; interval_hours: number; connectors: string[] }>('/api/sources/scheduler'),

  // Workspace
  listTenderLists: () => request<TenderList[]>('/api/workspace/lists'),
  createTenderList: (payload: { name: string; description?: string; color?: string }) =>
    request<TenderList>('/api/workspace/lists', { method: 'POST', body: JSON.stringify(payload) }),
  deleteTenderList: (id: number) => request<{ deleted: boolean }>(`/api/workspace/lists/${id}`, { method: 'DELETE' }),

  listSavedTenders: () => request<SavedTender[]>('/api/workspace/saved'),
  saveTender: (payload: {
    tender_db_id: number;
    list_id?: number | null;
    application_status?: string;
    notes?: string;
    reminder_date?: string | null;
  }) => request<SavedTender>('/api/workspace/saved', { method: 'POST', body: JSON.stringify(payload) }),
  updateSavedTender: (
    tenderDbId: number,
    payload: {
      list_id?: number | null;
      application_status?: string;
      notes?: string;
      reminder_date?: string | null;
    }
  ) => request<SavedTender>(`/api/workspace/saved/${tenderDbId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  unsaveTender: (tenderDbId: number) =>
    request<{ deleted: boolean }>(`/api/workspace/saved/${tenderDbId}`, { method: 'DELETE' }),

  // Alerts & Inbox
  listAlerts: () => request<AlertRule[]>('/api/workspace/alerts'),
  createAlert: (payload: {
    name: string;
    keywords: string;
    state?: string | null;
    sector?: string | null;
    category?: string | null;
    frequency?: string;
  }) => request<AlertRule>('/api/workspace/alerts', { method: 'POST', body: JSON.stringify(payload) }),
  updateAlert: (id: number, payload: Partial<AlertRule>) =>
    request<AlertRule>(`/api/workspace/alerts/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteAlert: (id: number) => request<{ deleted: boolean }>(`/api/workspace/alerts/${id}`, { method: 'DELETE' }),
  listAlertInbox: () => request<AlertNotification[]>('/api/workspace/inbox'),
  markNotificationRead: (id: number) => request<{ read: boolean }>(`/api/workspace/inbox/${id}/read`, { method: 'POST' }),
  markAllNotificationsRead: () => request<{ ok: boolean }>('/api/workspace/inbox/read-all', { method: 'POST' }),

  // Profile
  getBusinessProfile: () => request<BusinessProfile>('/api/workspace/profile'),
  updateBusinessProfile: (payload: Omit<BusinessProfile, 'id' | 'updated_at'>) =>
    request<BusinessProfile>('/api/workspace/profile', { method: 'PUT', body: JSON.stringify(payload) }),

  // AI
  getAiStatus: () => request<{ gemini_configured: boolean; model: string; zero_hallucination_mode: boolean }>('/api/ai/status'),
  analyzeTender: (tenderDbId: number, forceRefresh = false) =>
    request<AiTenderAnalysis>(`/api/ai/analyze/${tenderDbId}${toQuery({ force_refresh: forceRefresh || undefined })}`, {
      method: 'POST',
    }),
  matchTender: (tenderDbId: number) => request<AiMatchScore>(`/api/ai/match/${tenderDbId}`),
  aiChat: (message: string, tenderDbId?: number) =>
    request<AiChatResponse>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, tender_db_id: tenderDbId }),
    }),
};
