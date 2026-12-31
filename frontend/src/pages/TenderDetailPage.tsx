import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Building2,
  CheckCircle2,
  CheckSquare,
  Copy,
  ExternalLink,
  FileText,
  FileUp,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { formatDate, formatInr, formatRelativeDeadline } from '../lib/format';
import type { AiMatchScore, AiTenderAnalysis, TenderDetail, TenderList } from '../types';
import { Button, Card, SectionLabel, Skeleton, StatusBadge, cn } from '../components/ui/Primitives';

interface TenderDetailPageProps {
  onSavedChanged: () => void;
  onTenderEnriched: () => void;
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

export default function TenderDetailPage({
  onSavedChanged,
  onTenderEnriched,
  onToast,
}: TenderDetailPageProps) {
  const { id } = useParams();
  const navigate = useNavigate();
  const tenderId = id && /^\d+$/.test(id) ? Number(id) : null;

  const [detail, setDetail] = useState<TenderDetail | null>(null);
  const [analysis, setAnalysis] = useState<AiTenderAnalysis | null>(null);
  const [matchScore, setMatchScore] = useState<AiMatchScore | null>(null);
  const [lists, setLists] = useState<TenderList[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [selectedListId, setSelectedListId] = useState('');
  const [appStatus, setAppStatus] = useState('saved');
  const [notes, setNotes] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [savingWs, setSavingWs] = useState(false);

  const loadAll = (tid: number) => {
    setLoading(true);
    Promise.all([
      api.getTenderDetail(tid),
      api.analyzeTender(tid),
      api.matchTender(tid),
      api.listTenderLists(),
      api.listSavedTenders(),
    ])
      .then(([d, an, match, tls, savedAll]) => {
        setDetail(d);
        setAnalysis(an);
        setMatchScore(match);
        setLists(tls);
        const found = savedAll.find((s) => s.tender_db_id === tid);
        if (found) {
          setSelectedListId(found.list_id ? String(found.list_id) : '');
          setAppStatus(found.application_status);
          setNotes(found.notes || '');
          setReminderDate(found.reminder_date || '');
        }
      })
      .catch((err) => onToast('Could not load tender dossier', err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (tenderId) {
      setCheckedSteps({});
      loadAll(tenderId);
    }
  }, [tenderId]);

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    onToast('Dossier link copied', window.location.pathname, 'success');
  };

  const handleToggleSave = async () => {
    if (!detail) return;
    setSavingWs(true);
    try {
      if (detail.is_saved) {
        await api.unsaveTender(detail.id);
        setDetail({ ...detail, is_saved: false, saved_status: null });
        onToast('Removed from Bid Pipeline');
      } else {
        await api.saveTender({
          tender_db_id: detail.id,
          list_id: selectedListId ? Number(selectedListId) : null,
          application_status: appStatus,
          notes: notes || undefined,
          reminder_date: reminderDate || null,
        });
        setDetail({ ...detail, is_saved: true, saved_status: appStatus });
        onToast('Added to Bid Pipeline', detail.tender_id, 'success');
      }
      onSavedChanged();
    } catch (err: any) {
      onToast('Action failed', err.message, 'error');
    } finally {
      setSavingWs(false);
    }
  };

  const handleSaveTracking = async () => {
    if (!detail) return;
    setSavingWs(true);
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
      onToast('Pipeline tracking saved', `Stage: ${appStatus.replace('_', ' ')}`, 'success');
    } catch (err: any) {
      onToast('Save failed', err.message, 'error');
    } finally {
      setSavingWs(false);
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !tenderId) return;
    setUploadingPdf(true);
    try {
      const parsed = await api.uploadNitPdf(tenderId, file);
      onToast(
        'NIT / RFP PDF Extracted',
        `Parsed ${parsed.page_count} page(s) with citations & enriched financials.`,
        'success'
      );
      loadAll(tenderId);
      onTenderEnriched();
    } catch (err: any) {
      onToast('PDF extraction failed', err.message, 'error');
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  if (loading || !detail) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
        <div className="grid lg:grid-cols-12 gap-6">
          <Skeleton className="h-[520px] lg:col-span-8" />
          <Skeleton className="h-[520px] lg:col-span-4" />
        </div>
      </div>
    );
  }

  const checklistTotal = analysis?.readiness_checklist.length || 0;
  const checklistDone = Object.values(checkedSteps).filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* Top Dossier Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E3E0D7] dark:border-[#22252D]">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
          <span className="text-[#CECAC0] dark:text-[#333742]">|</span>
          <span className="font-mono text-xs font-semibold text-[#0F4C3A] dark:text-emerald-400">
            {detail.tender_id}
          </span>
          <StatusBadge status={detail.status} />
          {detail.uploaded_pdfs.length > 0 && (
            <span className="rounded border border-[#C2DFD5] bg-[#EAF3F0] px-2 py-0.5 text-[10px] font-medium text-[#0F4C3A]">
              NIT PDF Verified ({detail.uploaded_pdfs.length})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleCopyLink}>
            <Copy className="h-3.5 w-3.5" />
            Copy Link
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/copilot?tenderId=${detail.id}`)}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400" />
            Ask Copilot
          </Button>
          <Button variant="secondary" size="sm" onClick={handleToggleSave} disabled={savingWs}>
            {detail.is_saved ? (
              <>
                <BookmarkCheck className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400" />
                In Pipeline
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5" />
                Save to Pipeline
              </>
            )}
          </Button>
          <a
            href={detail.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-7.5 items-center gap-1.5 rounded-md bg-[#0F4C3A] px-3 text-xs font-medium text-[#F6F5F1] hover:bg-[#0B3A2C] transition-colors"
          >
            Official Portal
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Two-Column Institutional Dossier */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 8 COLUMNS: Specification Ledger, AI Dossier, NIT PDF Extractor, Notice Text */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Masthead */}
          <div>
            <SectionLabel>{detail.sector} · {detail.tender_category} · {detail.source_name}</SectionLabel>
            <h1 className="mt-1.5 font-editorial text-[26px] sm:text-[30px] font-medium leading-[1.18] text-[#141517] dark:text-[#F3F2EE]">
              {detail.title}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C5F66] dark:text-[#9A9EA8]">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[#888B93]" />
                {detail.organisation}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#888B93]" />
                {detail.location || detail.state}
              </span>
              {detail.reference_number && (
                <span className="font-mono text-[11px] text-[#888B93]">Ref: {detail.reference_number}</span>
              )}
            </div>
          </div>

          {/* 2x3 Hairline Specification Matrix */}
          <Card className="grid grid-cols-2 sm:grid-cols-3 divide-x divide-y divide-[#E3E0D7] dark:divide-[#22252D] overflow-hidden">
            {[
              { label: 'Published Date', value: formatDate(detail.published_date, true) },
              {
                label: 'Closing Deadline',
                value: formatDate(detail.closing_date, true),
                sub: formatRelativeDeadline(detail.closing_date),
                accent: 'text-[#B45309] dark:text-amber-400',
              },
              { label: 'Procurement Method', value: detail.procurement_method || 'Open Tender' },
              { label: 'Estimated Value', value: formatInr(detail.estimated_value_inr) },
              { label: 'EMD / Bid Security', value: formatInr(detail.emd_amount_inr) },
              { label: 'Tender Document Fee', value: formatInr(detail.tender_fee_inr) },
            ].map((cell) => (
              <div key={cell.label} className="p-4">
                <div className="text-[10px] font-semibold uppercase tracking-[0.07em] text-[#888B93]">{cell.label}</div>
                <div className="mt-1.5 font-mono text-xs font-semibold tabular-nums text-[#141517] dark:text-[#F3F2EE]">
                  {cell.value}
                </div>
                {cell.sub && <div className={cn('mt-0.5 font-mono text-[11px] font-medium', cell.accent)}>{cell.sub}</div>}
              </div>
            ))}
          </Card>

          {/* AI Grounded Intelligence Brief */}
          {analysis && (
            <Card className="p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFEDE7] dark:border-[#1D2027]">
                <div>
                  <SectionLabel>Grounded Intelligence Synthesis</SectionLabel>
                  <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">
                    Executive Summary &amp; Qualification Requirements
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#5C5F66] dark:text-[#9A9EA8]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400" />
                  {analysis.provider}
                </span>
              </div>

              <p className="text-[13px] leading-relaxed text-[#141517] dark:text-[#E5E4DF]">{analysis.summary}</p>

              <div className="grid sm:grid-cols-2 gap-5 pt-1">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C5F66] dark:text-[#9A9EA8] mb-2">
                    Eligibility &amp; Qualification
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#141517] dark:text-[#D8D7D2] list-disc pl-4 leading-relaxed">
                    {analysis.eligibility_requirements.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C5F66] dark:text-[#9A9EA8] mb-2">
                    Required Bid Documents
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#141517] dark:text-[#D8D7D2] list-disc pl-4 leading-relaxed">
                    {analysis.required_documents.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {analysis.unavailable_fields.length > 0 && (
                <div className="rounded-md border border-[#F3D9B1] bg-[#FEF5E7]/70 p-3.5 text-xs dark:border-amber-900/60 dark:bg-amber-950/20">
                  <div className="font-semibold text-[#9A4708] dark:text-amber-300 mb-1">
                    Explicit Disclosure — Unavailable in Public Feed
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[#7C4A03] dark:text-amber-200/90">
                    {analysis.unavailable_fields.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}

          {/* Official NIT / RFP PDF Extractor */}
          <Card className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EFEDE7] dark:border-[#1D2027]">
              <div>
                <SectionLabel>Document Intelligence</SectionLabel>
                <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">
                  NIT / RFP PDF Extractor (Page-Cited)
                </h2>
                <p className="text-xs text-[#5C5F66] dark:text-[#9A9EA8] mt-0.5">
                  Upload the official portal PDF to extract Estimated Value, EMD, Turnover, and MSME clauses with page citations.
                </p>
              </div>
              <label className="inline-flex h-8.5 items-center gap-1.5 rounded-md bg-[#0F4C3A] px-3.5 text-xs font-medium text-[#F6F5F1] hover:bg-[#0B3A2C] cursor-pointer shrink-0 transition-colors">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingPdf ? 'Parsing PDF…' : 'Upload NIT PDF'}</span>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  disabled={uploadingPdf}
                  onChange={handlePdfUpload}
                  className="hidden"
                />
              </label>
            </div>

            {detail.uploaded_pdfs.length === 0 ? (
              <div className="rounded-md border border-dashed border-[#CECAC0] bg-[#FBFBF9] py-6 px-4 text-center text-xs text-[#5C5F66] dark:border-[#2E323D] dark:bg-[#14161B] dark:text-[#9A9EA8]">
                <FileUp className="h-5 w-5 mx-auto mb-1.5 text-[#888B93]" />
                No NIT/RFP PDF attached yet. Upload a PDF above to automatically enrich this tender's verified INR values.
              </div>
            ) : (
              <div className="space-y-3">
                {detail.uploaded_pdfs.map((pdf) => (
                  <div key={pdf.id} className="rounded-md border border-[#E3E0D7] p-4 space-y-3 dark:border-[#252830]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#141517] dark:text-[#F3F2EE]">{pdf.filename}</span>
                      <span className="font-mono text-[11px] text-[#888B93]">
                        {pdf.page_count} page(s) · {pdf.provider}
                      </span>
                    </div>
                    {pdf.extracted.eligibility_clauses && pdf.extracted.eligibility_clauses.length > 0 && (
                      <div className="space-y-1.5">
                        {pdf.extracted.eligibility_clauses.map((c, i) => (
                          <div key={i} className="rounded bg-[#F6F5F1] px-3 py-2 text-[11px] dark:bg-[#16191F]">
                            <span className="font-mono font-semibold text-[#0F4C3A] dark:text-emerald-400 mr-2">
                              [{c.page}]
                            </span>
                            <span className="text-[#141517] dark:text-[#E5E4DF]">{c.excerpt}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Official Links, Contact & Notice Text */}
          <Card className="p-5 space-y-5">
            {detail.documents.length > 0 && (
              <div>
                <SectionLabel className="mb-2">Official Provenance &amp; Links</SectionLabel>
                <div className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027] border border-[#E3E0D7] dark:border-[#252830] rounded-md">
                  {detail.documents.map((doc, i) => (
                    <a
                      key={i}
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between px-3.5 py-2.5 text-xs hover:bg-[#FBFBF9] dark:hover:bg-[#15181E] transition-colors"
                    >
                      <span className="flex items-center gap-2 font-medium text-[#141517] dark:text-[#F3F2EE] truncate">
                        <FileText className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{doc.title}</span>
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#888B93] shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {(detail.contact_name || detail.contact_email || detail.contact_phone) && (
              <div>
                <SectionLabel className="mb-2">Issuing Authority Contact</SectionLabel>
                <div className="rounded-md border border-[#E3E0D7] bg-[#FBFBF9] p-3.5 text-xs space-y-1 dark:border-[#252830] dark:bg-[#14161B]">
                  {detail.contact_name && <div className="font-semibold">{detail.contact_name}</div>}
                  {detail.contact_email && (
                    <div className="flex items-center gap-1.5 text-[#5C5F66] dark:text-[#9A9EA8]">
                      <Mail className="h-3.5 w-3.5" /> {detail.contact_email}
                    </div>
                  )}
                  {detail.contact_phone && (
                    <div className="flex items-center gap-1.5 text-[#5C5F66] dark:text-[#9A9EA8]">
                      <Phone className="h-3.5 w-3.5" /> {detail.contact_phone}
                    </div>
                  )}
                </div>
              </div>
            )}

            {detail.description && (
              <div>
                <SectionLabel className="mb-2">Retrieved Official Notice Text</SectionLabel>
                <div className="rounded-md border border-[#E3E0D7] bg-[#FBFBF9] p-4 text-xs leading-relaxed text-[#5C5F66] whitespace-pre-wrap max-h-80 overflow-y-auto dark:border-[#252830] dark:bg-[#14161B] dark:text-[#B5B8C0]">
                  {detail.description}
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT 4 COLUMNS: Sticky Decision Rail (Fitment Score + Checklist + Pipeline Tracker) */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-16">
          {/* Explainable Fitment Score */}
          {matchScore && (
            <Card className="p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <SectionLabel>Fitment Evaluation</SectionLabel>
                  <div className="mt-1 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">
                    {matchScore.verdict}
                  </div>
                  <div className="text-[11px] text-[#888B93]">{matchScore.company_name}</div>
                </div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-[#0F4C3A] dark:text-emerald-400">
                  {matchScore.score}
                  <span className="text-xs text-[#888B93] font-normal">/100</span>
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-[#EFEDE7] dark:bg-[#22252D] overflow-hidden">
                <div className="h-full bg-[#0F4C3A] dark:bg-emerald-500" style={{ width: `${matchScore.score}%` }} />
              </div>

              <div className="space-y-2 text-xs">
                {matchScore.reasons.map((r, i) => (
                  <div key={i} className="flex items-start gap-2 text-[#141517] dark:text-[#D8D7D2]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{r}</span>
                  </div>
                ))}
                {matchScore.gaps.map((g, i) => (
                  <div key={i} className="flex items-start gap-2 text-[#5C5F66] dark:text-[#9A9EA8]">
                    <AlertCircle className="h-3.5 w-3.5 text-[#B45309] dark:text-amber-400 shrink-0 mt-0.5" />
                    <span>{g}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Interactive Bid-Readiness Checklist */}
          {analysis && (
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <SectionLabel>Execution</SectionLabel>
                  <h3 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">
                    Readiness Checklist
                  </h3>
                </div>
                <span className="font-mono text-[11px] font-medium tabular-nums text-[#0F4C3A] dark:text-emerald-400">
                  {checklistDone}/{checklistTotal}
                </span>
              </div>
              <div className="space-y-1.5">
                {analysis.readiness_checklist.map((item, idx) => {
                  const done = !!checkedSteps[idx];
                  return (
                    <button
                      key={idx}
                      onClick={() => setCheckedSteps((p) => ({ ...p, [idx]: !p[idx] }))}
                      className="w-full flex items-start gap-2 rounded-md border border-[#EFEDE7] p-2.5 text-left hover:bg-[#FBFBF9] dark:border-[#1F222A] dark:hover:bg-[#15181E] cursor-pointer transition-colors"
                    >
                      {done ? (
                        <CheckSquare className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="h-3.5 w-3.5 text-[#CECAC0] dark:text-[#3A3E4A] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className={cn('text-xs font-medium', done && 'line-through text-[#888B93]')}>
                          {item.step}
                        </div>
                        <div className="text-[11px] text-[#888B93] mt-0.5 line-clamp-2">{item.detail}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Pipeline Tracker */}
          <Card className="p-5 space-y-3 text-xs">
            <SectionLabel>Bid Pipeline Tracking</SectionLabel>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="d-stage" className="block text-[11px] font-medium text-[#5C5F66] mb-1">Stage</label>
                <select
                  id="d-stage"
                  value={appStatus}
                  onChange={(e) => setAppStatus(e.target.value)}
                  className="w-full h-8 rounded-md border border-[#E3E0D7] bg-white px-2 text-xs dark:border-[#262932] dark:bg-[#16191F]"
                >
                  {APP_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="d-list" className="block text-[11px] font-medium text-[#5C5F66] mb-1">List</label>
                <select
                  id="d-list"
                  value={selectedListId}
                  onChange={(e) => setSelectedListId(e.target.value)}
                  className="w-full h-8 rounded-md border border-[#E3E0D7] bg-white px-2 text-xs dark:border-[#262932] dark:bg-[#16191F]"
                >
                  <option value="">Unassigned</option>
                  {lists.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="d-rem" className="block text-[11px] font-medium text-[#5C5F66] mb-1">Reminder Date</label>
              <input
                id="d-rem"
                type="date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
                className="w-full h-8 rounded-md border border-[#E3E0D7] bg-white px-2.5 text-xs font-mono dark:border-[#262932] dark:bg-[#16191F]"
              />
            </div>

            <div>
              <label htmlFor="d-notes" className="block text-[11px] font-medium text-[#5C5F66] mb-1">Internal Bid Notes</label>
              <textarea
                id="d-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Consortium notes, pre-bid queries, EMD readiness…"
                className="w-full rounded-md border border-[#E3E0D7] bg-white p-2.5 text-xs dark:border-[#262932] dark:bg-[#16191F]"
              />
            </div>

            <Button variant="primary" size="md" className="w-full" onClick={handleSaveTracking} disabled={savingWs}>
              {savingWs ? 'Saving…' : 'Save to Bid Pipeline'}
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
