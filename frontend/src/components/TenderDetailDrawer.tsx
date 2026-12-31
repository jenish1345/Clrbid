import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  ExternalLink,
  FileText,
  FileUp,
  Info,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Square,
  Target,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, formatInr, formatRelativeDeadline } from '../lib/format';
import type { AiMatchScore, AiTenderAnalysis, TenderDetail, TenderList } from '../types';
import { Button, Skeleton, StatusBadge, cn } from './ui/Primitives';

interface TenderDetailDrawerProps {
  tenderId: number | null;
  onClose: () => void;
  onAskAiAboutTender: (tenderId: number, title: string) => void;
  onSavedChanged: () => void;
  onTenderEnriched?: () => void;
  onToast: (title: string, description?: string, tone?: 'info' | 'success' | 'error') => void;
}

const APP_STATUSES = [
  { value: 'saved', label: 'Saved' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'preparing_bid', label: 'Preparing Bid' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'won', label: 'Won' },
  { value: 'dropped', label: 'Dropped' },
];

export function TenderDetailDrawer({
  tenderId,
  onClose,
  onAskAiAboutTender,
  onSavedChanged,
  onTenderEnriched,
  onToast,
}: TenderDetailDrawerProps) {
  const [detail, setDetail] = useState<TenderDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'pdf' | 'ai' | 'workspace'>('overview');

  const [analysis, setAnalysis] = useState<AiTenderAnalysis | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [matchScore, setMatchScore] = useState<AiMatchScore | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [uploadingPdf, setUploadingPdf] = useState(false);

  const [lists, setLists] = useState<TenderList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [appStatus, setAppStatus] = useState<string>('saved');
  const [notes, setNotes] = useState<string>('');
  const [reminderDate, setReminderDate] = useState<string>('');
  const [savingWorkspace, setSavingWorkspace] = useState(false);

  const loadTender = (id: number) => {
    setLoading(true);
    Promise.all([
      api.getTenderDetail(id),
      api.matchTender(id),
      api.listTenderLists(),
      api.listSavedTenders(),
    ])
      .then(([d, match, tls, savedAll]) => {
        setDetail(d);
        setMatchScore(match);
        setLists(tls);
        const found = savedAll.find((s) => s.tender_db_id === id);
        if (found) {
          setSelectedListId(found.list_id ? String(found.list_id) : '');
          setAppStatus(found.application_status);
          setNotes(found.notes || '');
          setReminderDate(found.reminder_date || '');
        } else {
          setSelectedListId('');
          setAppStatus('saved');
          setNotes('');
          setReminderDate('');
        }
      })
      .catch((err) => onToast('Failed to load tender details', err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!tenderId) {
      setDetail(null);
      setAnalysis(null);
      setMatchScore(null);
      return;
    }
    setActiveTab('overview');
    setCheckedSteps({});
    setAnalysis(null);
    loadTender(tenderId);
  }, [tenderId]);

  const handleRunAiAnalysis = async (force = false) => {
    if (!tenderId) return;
    setAnalysisLoading(true);
    try {
      const res = await api.analyzeTender(tenderId, force);
      setAnalysis(res);
    } catch (err: any) {
      onToast('AI analysis error', err.message, 'error');
    } finally {
      setAnalysisLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'ai' && tenderId && !analysis && !analysisLoading) {
      handleRunAiAnalysis(false);
    }
  }, [activeTab, tenderId]);

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !tenderId) return;
    setUploadingPdf(true);
    try {
      const parsed = await api.uploadNitPdf(tenderId, file);
      onToast(
        'NIT / RFP PDF Extracted',
        `Parsed ${parsed.page_count} page(s) with page citations & updated tender financials.`,
        'success'
      );
      setAnalysis(null);
      loadTender(tenderId);
      onTenderEnriched?.();
    } catch (err: any) {
      onToast('PDF extraction failed', err.message, 'error');
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  const handleToggleSave = async () => {
    if (!detail) return;
    setSavingWorkspace(true);
    try {
      if (detail.is_saved) {
        await api.unsaveTender(detail.id);
        setDetail({ ...detail, is_saved: false, saved_status: null });
        onToast('Removed from Saved Tenders');
      } else {
        await api.saveTender({
          tender_db_id: detail.id,
          list_id: selectedListId ? Number(selectedListId) : null,
          application_status: appStatus,
          notes: notes || undefined,
          reminder_date: reminderDate || null,
        });
        setDetail({ ...detail, is_saved: true, saved_status: appStatus });
        onToast('Tender saved to your workspace', detail.tender_id, 'success');
      }
      onSavedChanged();
    } catch (err: any) {
      onToast('Could not update bookmark', err.message, 'error');
    } finally {
      setSavingWorkspace(false);
    }
  };

  const handleSaveWorkspaceTracking = async () => {
    if (!detail) return;
    setSavingWorkspace(true);
    try {
      await api.saveTender({
        tender_db_id: detail.id,
        list_id: selectedListId ? Number(selectedListId) : null,
        application_status: appStatus,
        notes,
        reminder_date: reminderDate || null,
      });
      setDetail({ ...detail, is_saved: true, saved_status: appStatus });
      onSavedChanged();
      onToast('Workspace tracking updated', `Status: ${appStatus.replace('_', ' ')}`, 'success');
    } catch (err: any) {
      onToast('Update failed', err.message, 'error');
    } finally {
      setSavingWorkspace(false);
    }
  };

  if (!tenderId) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-950/35 backdrop-blur-[2px]" onClick={onClose} />

      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0D1320]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            {loading || !detail ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-5 w-96" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-medium text-blue-600 dark:text-blue-400">
                    {detail.tender_id}
                  </span>
                  <StatusBadge status={detail.status} />
                  {detail.uploaded_pdfs.length > 0 && (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                      NIT PDF Verified ({detail.uploaded_pdfs.length})
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 text-base font-semibold leading-snug text-slate-900 dark:text-white">
                  {detail.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{detail.organisation}</span>
                </p>
              </>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close drawer">
            <X className="h-4.5 w-4.5" />
          </Button>
        </div>

        {/* Action Strip */}
        {detail && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/70 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'overview', label: 'Details' },
                  { id: 'pdf', label: `NIT PDF (${detail.uploaded_pdfs.length})` },
                  { id: 'ai', label: 'AI Analysis' },
                  { id: 'workspace', label: 'Track' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap',
                    activeTab === tab.id
                      ? 'bg-white text-slate-900 shadow-2xs border border-slate-200 dark:bg-slate-800 dark:text-white dark:border-slate-700'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  )}
                >
                  {tab.id === 'ai' && <Sparkles className="h-3 w-3 text-blue-600" />}
                  {tab.id === 'pdf' && <FileUp className="h-3 w-3 text-emerald-600" />}
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleToggleSave} disabled={savingWorkspace}>
                {detail.is_saved ? (
                  <>
                    <BookmarkCheck className="h-3.5 w-3.5 text-blue-600" />
                    Saved
                  </>
                ) : (
                  <>
                    <Bookmark className="h-3.5 w-3.5" />
                    Save
                  </>
                )}
              </Button>
              <a
                href={detail.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                Official Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {loading || !detail ? (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-44 w-full" />
            </div>
          ) : activeTab === 'overview' ? (
            <>
              {matchScore && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-sm font-bold tabular-nums text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                        {matchScore.score}%
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            Profile Fit: {matchScore.verdict}
                          </span>
                          <span className="text-[11px] text-slate-500">for {matchScore.company_name}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {matchScore.reasons[0] || matchScore.gaps[0]}
                        </p>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setActiveTab('ai')}>
                      Full AI Breakdown
                    </Button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200/90 p-3 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Calendar className="h-3.5 w-3.5" /> Published Date
                  </div>
                  <div className="mt-1 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatDate(detail.published_date, true)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 p-3 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-amber-600" /> Closing Date
                  </div>
                  <div className="mt-1 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatDate(detail.closing_date, true)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                    {formatRelativeDeadline(detail.closing_date)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 p-3 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">Estimated Value</div>
                  <div className="mt-1 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatInr(detail.estimated_value_inr)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 p-3 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">EMD / Bid Security</div>
                  <div className="mt-1 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatInr(detail.emd_amount_inr)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 p-3 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">Tender Fee</div>
                  <div className="mt-1 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatInr(detail.tender_fee_inr)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 p-3 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <MapPin className="h-3.5 w-3.5" /> Location
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {detail.location || detail.state}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/90 divide-y divide-slate-100 dark:border-slate-800 dark:divide-slate-800/80 text-xs">
                {[
                  ['Reference Number', detail.reference_number || 'Not disclosed'],
                  ['Department / Project', detail.department || detail.organisation],
                  ['Sector / Category', `${detail.sector} · ${detail.tender_category}`],
                  ['Procurement Method', detail.procurement_method || 'Open Tender'],
                  ['Source Portal', detail.source_name],
                  ['Last Verified', formatDate(detail.last_verified_at, true)],
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-3 gap-2 px-3.5 py-2.5">
                    <span className="text-slate-500 dark:text-slate-400">{k}</span>
                    <span className="col-span-2 font-medium text-slate-900 dark:text-slate-100 break-words">{v}</span>
                  </div>
                ))}
              </div>

              {detail.portal_search_hint && (
                <div className="flex items-start gap-2.5 rounded-xl border border-blue-200/70 bg-blue-50/50 p-3.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
                  <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                  <div>
                    <div className="font-semibold">Official Verification Path</div>
                    <div className="mt-0.5 opacity-90">{detail.portal_search_hint}</div>
                  </div>
                </div>
              )}

              {detail.documents.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Official Source &amp; Document Links
                  </h3>
                  <div className="space-y-2">
                    {detail.documents.map((doc, idx) => (
                      <a
                        key={idx}
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:hover:border-blue-800 dark:hover:bg-blue-950/20 transition-colors"
                      >
                        <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200 truncate">
                          <FileText className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                          <span className="truncate">{doc.title}</span>
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {(detail.contact_name || detail.contact_email || detail.contact_phone) && (
                <div className="rounded-xl border border-slate-200/90 p-3.5 dark:border-slate-800">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Issuing Agency Contact
                  </h3>
                  <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {detail.contact_name && <div className="font-medium">{detail.contact_name}</div>}
                    {detail.contact_email && (
                      <div className="flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        <span>{detail.contact_email}</span>
                      </div>
                    )}
                    {detail.contact_phone && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span>{detail.contact_phone}</span>
                      </div>
                    )}
                    {detail.contact_address && <div className="text-slate-500 mt-1">{detail.contact_address}</div>}
                  </div>
                </div>
              )}

              {detail.description && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Retrieved Official Notice Text
                  </h3>
                  <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-700 whitespace-pre-wrap dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300 max-h-72 overflow-y-auto">
                    {detail.description}
                  </div>
                </div>
              )}
            </>
          ) : activeTab === 'pdf' ? (
            /* NIT / RFP PDF Extractor Tab */
            <div className="space-y-4">
              <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-900/50">
                <Upload className="mx-auto h-7 w-7 text-blue-600 mb-2" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Upload Official NIT / RFP PDF Document
                </h3>
                <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                  Automatically extracts Estimated Value, EMD, Tender Fee, MSME exemptions, Eligibility criteria, and
                  Required Annexures with exact <strong>page-number citations</strong> — and updates this tender record.
                </p>
                <label className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-[#2563EB] px-4 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer transition-colors">
                  <FileUp className="h-3.5 w-3.5" />
                  <span>{uploadingPdf ? 'Parsing PDF…' : 'Choose Official PDF (.pdf)'}</span>
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    disabled={uploadingPdf}
                    onChange={handlePdfUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {detail.uploaded_pdfs.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Parsed NIT / RFP Documents ({detail.uploaded_pdfs.length})
                  </h4>
                  {detail.uploaded_pdfs.map((pdf) => (
                    <div key={pdf.id} className="rounded-xl border border-slate-200 p-4 space-y-3 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">{pdf.filename}</div>
                          <div className="text-[11px] text-slate-500">
                            {pdf.page_count} page(s) · {pdf.provider} · {formatDate(pdf.created_at, true)}
                          </div>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          Extracted
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900">
                          <div className="text-[10px] text-slate-400">
                            Est. Value {pdf.extracted.estimated_value_page ? `(${pdf.extracted.estimated_value_page})` : ''}
                          </div>
                          <div className="font-semibold tabular-nums mt-0.5">
                            {formatInr(pdf.extracted.estimated_value_inr)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900">
                          <div className="text-[10px] text-slate-400">
                            EMD {pdf.extracted.emd_page ? `(${pdf.extracted.emd_page})` : ''}
                          </div>
                          <div className="font-semibold tabular-nums mt-0.5">
                            {formatInr(pdf.extracted.emd_amount_inr)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900">
                          <div className="text-[10px] text-slate-400">
                            Tender Fee {pdf.extracted.tender_fee_page ? `(${pdf.extracted.tender_fee_page})` : ''}
                          </div>
                          <div className="font-semibold tabular-nums mt-0.5">
                            {formatInr(pdf.extracted.tender_fee_inr)}
                          </div>
                        </div>
                      </div>

                      {pdf.extracted.eligibility_clauses && pdf.extracted.eligibility_clauses.length > 0 && (
                        <div>
                          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                            Page-Cited Eligibility Clauses
                          </div>
                          <div className="space-y-1.5">
                            {pdf.extracted.eligibility_clauses.map((c, i) => (
                              <div key={i} className="rounded-lg border border-slate-100 bg-slate-50/70 p-2 text-[11px] dark:border-slate-800 dark:bg-slate-900/60">
                                <span className="font-mono font-semibold text-blue-600 mr-1.5">[{c.page}]</span>
                                <span className="text-slate-700 dark:text-slate-300">{c.excerpt}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {pdf.extracted.msme_exemption_notes && pdf.extracted.msme_exemption_notes.length > 0 && (
                        <div>
                          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                            MSME / Startup Exemption Clauses
                          </div>
                          {pdf.extracted.msme_exemption_notes.map((c, i) => (
                            <div key={i} className="text-[11px] text-slate-600 dark:text-slate-300">
                              <span className="font-mono font-semibold text-emerald-600 mr-1">[{c.page}]</span>
                              {c.excerpt}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeTab === 'ai' ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>Grounded strictly in retrieved notice &amp; PDF data · Zero fabrication</span>
                </div>
                <Button variant="secondary" size="sm" onClick={() => onAskAiAboutTender(detail.id, detail.title)}>
                  <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                  Ask AI
                </Button>
              </div>

              {matchScore && (
                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4 text-blue-600" />
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                        Business Profile Relevance Score
                      </h3>
                    </div>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      {matchScore.score} / 100 · {matchScore.verdict}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-3">
                    <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${matchScore.score}%` }} />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1.5">
                      <div className="font-semibold text-emerald-700 dark:text-emerald-400">Strengths</div>
                      {matchScore.reasons.map((r, i) => (
                        <div key={i} className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{r}</span>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1.5">
                      <div className="font-semibold text-amber-700 dark:text-amber-400">Gaps / Verify</div>
                      {matchScore.gaps.map((g, i) => (
                        <div key={i} className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
                          <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                          <span>{g}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {analysisLoading || !analysis ? (
                <div className="space-y-3">
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-32 w-full" />
                  <Skeleton className="h-40 w-full" />
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-1.5">
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Executive Summary</h3>
                      <span className="text-[10px] font-mono text-slate-400">{analysis.provider}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">{analysis.summary}</p>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-2.5">
                    {Object.entries(analysis.financial_requirements).map(([k, v]) => (
                      <div key={k} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                        <div className="text-[11px] text-slate-500 capitalize">{k.replace(/_/g, ' ')}</div>
                        <div className="mt-1 text-xs font-medium text-slate-900 dark:text-slate-100">{v}</div>
                      </div>
                    ))}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                        Eligibility Requirements
                      </h4>
                      <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                        {analysis.eligibility_requirements.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">Required Documents</h4>
                      <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                        {analysis.required_documents.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <h4 className="text-xs font-semibold text-slate-900 dark:text-white mb-2.5">
                      Tender-Readiness Checklist
                    </h4>
                    <div className="space-y-2">
                      {analysis.readiness_checklist.map((c, idx) => {
                        const checked = !!checkedSteps[idx];
                        return (
                          <button
                            key={idx}
                            onClick={() => setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                            className="w-full flex items-start gap-2.5 rounded-lg border border-slate-200/80 p-2.5 text-left hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900/60 cursor-pointer"
                          >
                            {checked ? (
                              <CheckSquare className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                            ) : (
                              <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className={cn('text-xs font-medium', checked && 'line-through text-slate-400')}>
                                {c.step}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">{c.detail}</div>
                            </div>
                            <span
                              className={cn(
                                'rounded px-1.5 py-0.5 text-[10px] font-medium shrink-0',
                                c.priority === 'High'
                                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              )}
                            >
                              {c.priority}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {analysis.unavailable_fields.length > 0 && (
                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 text-xs dark:border-amber-900/50 dark:bg-amber-950/20">
                      <div className="font-semibold text-amber-900 dark:text-amber-300 mb-1">
                        Fields Unavailable in Public Feed (Upload NIT PDF to Populate)
                      </div>
                      <ul className="list-disc pl-4 space-y-0.5 text-amber-800 dark:text-amber-200/90">
                        {analysis.unavailable_fields.map((u, i) => (
                          <li key={i}>{u}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 p-4 space-y-4 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Bid Pipeline &amp; Workspace Tracking
                </h3>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ws-status" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Application Status
                    </label>
                    <select
                      id="ws-status"
                      value={appStatus}
                      onChange={(e) => setAppStatus(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      {APP_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ws-list" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Personal Tender List
                    </label>
                    <select
                      id="ws-list"
                      value={selectedListId}
                      onChange={(e) => setSelectedListId(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="">Unassigned</option>
                      {lists.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="ws-reminder" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Deadline Reminder Date
                  </label>
                  <input
                    id="ws-reminder"
                    type="date"
                    value={reminderDate}
                    onChange={(e) => setReminderDate(e.target.value)}
                    className="w-full sm:w-56 h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="ws-notes" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Internal Bid Notes
                  </label>
                  <textarea
                    id="ws-notes"
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Record eligibility gaps, consortium partner details, pre-bid meeting dates, or EMD requirements..."
                    className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  {detail.is_saved && (
                    <Button variant="ghost" size="sm" onClick={handleToggleSave} disabled={savingWorkspace}>
                      Remove from Workspace
                    </Button>
                  )}
                  <Button variant="primary" size="sm" onClick={handleSaveWorkspaceTracking} disabled={savingWorkspace}>
                    {savingWorkspace ? 'Saving…' : 'Save Tracking Details'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
