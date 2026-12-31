import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bookmark,
  BookmarkCheck,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  RotateCcw,
  Search,
  Square,
  X,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { formatDate, formatInr, formatRelativeDeadline } from '../lib/format';
import type { FilterFacets, Tender, TenderListResponse } from '../types';
import { Button, Card, EmptyState, SectionLabel, Skeleton, StatusBadge, cn } from '../components/ui/Primitives';

interface ExplorePageProps {
  onSavedChanged: () => void;
  onToast: (title: string, description?: string, tone?: 'info' | 'success' | 'error') => void;
}

const DATE_PRESETS = [
  { id: '', label: 'All Dates' },
  { id: 'as_of_ref', label: 'Active · 31 Dec 2026' },
  { id: 'today', label: 'Today' },
  { id: 'last_7d', label: 'Last 7d' },
  { id: 'last_30d', label: 'Last 30d' },
  { id: 'closing_7d', label: 'Closing ≤ 7d' },
];

export default function ExplorePage({ onSavedChanged, onToast }: ExplorePageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [facets, setFacets] = useState<FilterFacets | null>(null);
  const [result, setResult] = useState<TenderListResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [showFilters, setShowFilters] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const debouncedQ = searchParams.get('q') || '';
  const stateFilter = searchParams.get('state') || '';
  const districtFilter = searchParams.get('district') || '';
  const sectorFilter = searchParams.get('sector') || '';
  const categoryFilter = searchParams.get('category') || '';
  const statusFilter = searchParams.has('status') ? searchParams.get('status') || '' : 'open';
  const sourceFilter = searchParams.get('source_code') || '';
  const orgFilter = searchParams.get('organisation') || '';
  const datePreset = searchParams.get('date_preset') || '';
  const pubFrom = searchParams.get('pub_from') || '';
  const pubTo = searchParams.get('pub_to') || '';
  const closeFrom = searchParams.get('close_from') || '';
  const closeTo = searchParams.get('close_to') || '';
  const sortBy = searchParams.get('sort_by') || 'published_date';
  const sortDir = (searchParams.get('sort_dir') as 'asc' | 'desc') || 'desc';
  const page = Number(searchParams.get('page') || '1');

  const updateParam = (patch: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    });
    if (resetPage) next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    setSearchInput(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput !== (searchParams.get('q') || '')) {
        updateParam({ q: searchInput });
      }
    }, 260);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    api.getFacets().then(setFacets).catch(() => {});
  }, []);

  const queryParams = useMemo(
    () => ({
      q: debouncedQ || undefined,
      state: stateFilter || undefined,
      district: districtFilter || undefined,
      sector: sectorFilter || undefined,
      category: categoryFilter || undefined,
      status: statusFilter || undefined,
      source_code: sourceFilter || undefined,
      organisation: orgFilter || undefined,
      date_preset: datePreset || undefined,
      pub_from: pubFrom || undefined,
      pub_to: pubTo || undefined,
      close_from: closeFrom || undefined,
      close_to: closeTo || undefined,
      sort_by: sortBy,
      sort_dir: sortDir,
      page,
      page_size: 20,
    }),
    [
      debouncedQ,
      stateFilter,
      districtFilter,
      sectorFilter,
      categoryFilter,
      statusFilter,
      sourceFilter,
      orgFilter,
      datePreset,
      pubFrom,
      pubTo,
      closeFrom,
      closeTo,
      sortBy,
      sortDir,
      page,
    ]
  );

  const fetchTenders = () => {
    setLoading(true);
    api
      .listTenders(queryParams)
      .then((res) => setResult(res))
      .catch((err) => onToast('Failed to load tenders', err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchTenders();
  }, [queryParams]);

  const resetAllFilters = () => {
    setSearchInput('');
    setSearchParams({ status: '' }, { replace: true });
    setSelectedIds(new Set());
  };

  const toggleSort = (col: string) => {
    if (sortBy === col) updateParam({ sort_dir: sortDir === 'desc' ? 'asc' : 'desc' });
    else updateParam({ sort_by: col, sort_dir: 'desc' });
  };

  const handleQuickBookmark = async (e: React.MouseEvent, tender: Tender) => {
    e.stopPropagation();
    try {
      if (tender.is_saved) {
        await api.unsaveTender(tender.id);
        onToast('Removed from Bid Pipeline');
      } else {
        await api.saveTender({ tender_db_id: tender.id, application_status: 'saved' });
        onToast('Added to Bid Pipeline', tender.tender_id, 'success');
      }
      fetchTenders();
      onSavedChanged();
    } catch (err: any) {
      onToast('Bookmark failed', err.message, 'error');
    }
  };

  const toggleSelectRow = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExport = (fmt: 'csv' | 'xlsx') => {
    const params: Record<string, string | number | undefined> =
      selectedIds.size > 0
        ? { ids: Array.from(selectedIds).join(',') }
        : {
            q: debouncedQ || undefined,
            state: stateFilter || undefined,
            sector: sectorFilter || undefined,
            category: categoryFilter || undefined,
            status: statusFilter || undefined,
            source_code: sourceFilter || undefined,
            date_preset: datePreset || undefined,
          };
    window.open(api.getExportUrl(fmt, params), '_blank');
    onToast(
      `Exporting ${fmt.toUpperCase()}`,
      selectedIds.size > 0 ? `${selectedIds.size} selected tender(s)` : `${result?.total || 0} matching tender(s)`,
      'success'
    );
  };

  const activeFilterCount = [
    stateFilter,
    districtFilter,
    sectorFilter,
    categoryFilter,
    statusFilter,
    sourceFilter,
    orgFilter,
    datePreset,
    pubFrom,
    pubTo,
    closeFrom,
    closeTo,
  ].filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-4 border-b border-[#E3E0D7] dark:border-[#22252D]">
        <div>
          <SectionLabel>Research Workbench · URL-Synced Discovery</SectionLabel>
          <h1 className="mt-1 font-editorial text-[28px] font-medium leading-tight text-[#141517] dark:text-[#F3F2EE]">
            Explore Verified Tenders
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setShowFilters((v) => !v)}>
            <Filter className="h-3.5 w-3.5" />
            <span>{showFilters ? 'Hide Filters' : 'Show Filters'}</span>
            {activeFilterCount > 0 && (
              <span className="font-mono text-[10px] font-semibold text-[#0F4C3A] dark:text-emerald-400">
                ({activeFilterCount})
              </span>
            )}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}>
            <Download className="h-3.5 w-3.5" />
            CSV {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}>
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400" />
            Excel {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
          </Button>
        </div>
      </div>

      {/* Search & Date Preset Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#888B93]" />
          <input
            id="explore-search"
            aria-label="Search tenders"
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by Tender ID, title, agency, department, location, or keywords…"
            className="h-9 w-full rounded-md border border-[#E3E0D7] bg-white pl-9 pr-8 text-xs text-[#141517] placeholder:text-[#888B93] focus:border-[#0F4C3A] focus:outline-none dark:border-[#252830] dark:bg-[#111317] dark:text-[#F3F2EE]"
          />
          {searchInput && (
            <button
              onClick={() => {
                setSearchInput('');
                updateParam({ q: null });
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#888B93] hover:text-[#141517] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#E3E0D7] bg-white p-0.5 dark:border-[#22252D] dark:bg-[#111317]">
          {DATE_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => updateParam({ date_preset: p.id, pub_from: null, pub_to: null })}
              className={cn(
                'rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap',
                datePreset === p.id
                  ? 'bg-[#0F4C3A] text-[#F6F5F1] dark:bg-[#1B6B53]'
                  : 'text-[#5C5F66] hover:text-[#141517] dark:text-[#9A9EA8] dark:hover:text-[#F3F2EE]'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Research Split */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {showFilters && (
          <Card className="w-full lg:w-64 shrink-0 p-4 space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-[#EFEDE7] dark:border-[#1D2027]">
              <SectionLabel>Faceted Filters</SectionLabel>
              <button
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F4C3A] hover:underline dark:text-emerald-400 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            {[
              {
                id: 'f-status',
                label: 'Status',
                value: statusFilter,
                onChange: (val: string) => {
                  const next = new URLSearchParams(searchParams);
                  next.set('status', val);
                  next.set('page', '1');
                  setSearchParams(next, { replace: true });
                },
                options: [
                  { value: '', label: 'All Statuses (Incl. Historical)' },
                  { value: 'open', label: 'Open (Active + Closing Soon)' },
                  { value: 'active', label: 'Active Only' },
                  { value: 'closing_soon', label: 'Closing Soon (≤7d)' },
                  { value: 'expired', label: 'Closed / Expired' },
                  { value: 'awarded', label: 'Contract Awarded' },
                ],
              },
              {
                id: 'f-state',
                label: 'State / UT',
                value: stateFilter,
                onChange: (val: string) => updateParam({ state: val }),
                options: [{ value: '', label: 'All States' }, ...(facets?.states || []).map((s) => ({ value: s, label: s }))],
              },
              {
                id: 'f-district',
                label: 'District',
                value: districtFilter,
                onChange: (val: string) => updateParam({ district: val }),
                options: [{ value: '', label: 'All Districts' }, ...(facets?.districts || []).map((d) => ({ value: d, label: d }))],
              },
              {
                id: 'f-sector',
                label: 'Sector',
                value: sectorFilter,
                onChange: (val: string) => updateParam({ sector: val }),
                options: [{ value: '', label: 'All Sectors' }, ...(facets?.sectors || []).map((s) => ({ value: s, label: s }))],
              },
              {
                id: 'f-cat',
                label: 'Category',
                value: categoryFilter,
                onChange: (val: string) => updateParam({ category: val }),
                options: [{ value: '', label: 'All Categories' }, ...(facets?.categories || []).map((c) => ({ value: c, label: c }))],
              },
              {
                id: 'f-source',
                label: 'Source Portal',
                value: sourceFilter,
                onChange: (val: string) => updateParam({ source_code: val }),
                options: [
                  { value: '', label: 'All Connected Portals' },
                  { value: 'tntenders', label: 'Tamil Nadu e-Procurement' },
                  { value: 'worldbank_india', label: 'World Bank India Procurement' },
                ],
              },
            ].map((field) => (
              <div key={field.id}>
                <label htmlFor={field.id} className="block text-[11px] font-medium text-[#5C5F66] dark:text-[#9A9EA8] mb-1">
                  {field.label}
                </label>
                <select
                  id={field.id}
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  className="w-full h-8 rounded-md border border-[#E3E0D7] bg-white px-2 text-xs text-[#141517] focus:border-[#0F4C3A] focus:outline-none dark:border-[#262932] dark:bg-[#16191F] dark:text-[#F3F2EE]"
                >
                  {field.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            <div>
              <label htmlFor="f-org" className="block text-[11px] font-medium text-[#5C5F66] dark:text-[#9A9EA8] mb-1">
                Agency / Organisation
              </label>
              <input
                id="f-org"
                type="text"
                value={orgFilter}
                onChange={(e) => updateParam({ organisation: e.target.value })}
                placeholder="TIDCO, CoC, MAWS…"
                className="w-full h-8 rounded-md border border-[#E3E0D7] bg-white px-2.5 text-xs focus:border-[#0F4C3A] focus:outline-none dark:border-[#262932] dark:bg-[#16191F]"
              />
            </div>

            <div className="border-t border-[#EFEDE7] pt-3 dark:border-[#1D2027] space-y-2">
              <div className="text-[11px] font-medium text-[#5C5F66] dark:text-[#9A9EA8]">Published Window</div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  aria-label="Published from"
                  type="date"
                  value={pubFrom}
                  onChange={(e) => updateParam({ pub_from: e.target.value, date_preset: null })}
                  className="h-7.5 rounded border border-[#E3E0D7] bg-white px-1.5 text-[11px] font-mono dark:border-[#262932] dark:bg-[#16191F]"
                />
                <input
                  aria-label="Published to"
                  type="date"
                  value={pubTo}
                  onChange={(e) => updateParam({ pub_to: e.target.value, date_preset: null })}
                  className="h-7.5 rounded border border-[#E3E0D7] bg-white px-1.5 text-[11px] font-mono dark:border-[#262932] dark:bg-[#16191F]"
                />
              </div>
              <div className="text-[11px] font-medium text-[#5C5F66] dark:text-[#9A9EA8] pt-1">Closing Window</div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  aria-label="Closing from"
                  type="date"
                  value={closeFrom}
                  onChange={(e) => updateParam({ close_from: e.target.value })}
                  className="h-7.5 rounded border border-[#E3E0D7] bg-white px-1.5 text-[11px] font-mono dark:border-[#262932] dark:bg-[#16191F]"
                />
                <input
                  aria-label="Closing to"
                  type="date"
                  value={closeTo}
                  onChange={(e) => updateParam({ close_to: e.target.value })}
                  className="h-7.5 rounded border border-[#E3E0D7] bg-white px-1.5 text-[11px] font-mono dark:border-[#262932] dark:bg-[#16191F]"
                />
              </div>
            </div>
          </Card>
        )}

        {/* Results Table Pane */}
        <div className="flex-1 min-w-0 w-full space-y-3">
          {/* Sub-toolbar: Count + Bulk selection */}
          <div className="flex items-center justify-between text-xs text-[#5C5F66] dark:text-[#9A9EA8]">
            <span className="font-mono text-[11px] tabular-nums">
              {loading ? 'Querying registry…' : `${result?.total ?? 0} verified tender(s)`}
            </span>
            {selectedIds.size > 0 && (
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-semibold text-[#0F4C3A] dark:text-emerald-400">
                  {selectedIds.size} selected
                </span>
                <button
                  onClick={() => setSelectedIds(new Set())}
                  className="text-[11px] underline text-[#5C5F66] hover:text-[#141517] cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <Card className="p-4 space-y-2.5">
              {[...Array(8)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </Card>
          ) : !result || result.items.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Search className="h-4.5 w-4.5" />}
                title="No verified tenders match your criteria"
                description="Broaden your state, sector, or status filter — or include historical records."
                action={
                  <Button variant="secondary" size="sm" onClick={resetAllFilters}>
                    Reset all filters
                  </Button>
                }
              />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E3E0D7] bg-[#FBFBF9] text-[10px] font-semibold uppercase tracking-[0.07em] text-[#888B93] dark:border-[#22252D] dark:bg-[#14161B]">
                    <tr>
                      <th className="w-9 px-3 py-2.5 text-center">Sel</th>
                      <th className="px-3 py-2.5">
                        <button onClick={() => toggleSort('title')} className="inline-flex items-center gap-1 hover:text-[#141517] dark:hover:text-[#F3F2EE] cursor-pointer">
                          Notice &amp; Tender ID <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3 py-2.5">
                        <button onClick={() => toggleSort('organisation')} className="inline-flex items-center gap-1 hover:text-[#141517] dark:hover:text-[#F3F2EE] cursor-pointer">
                          Agency / Geography <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3 py-2.5">
                        <button onClick={() => toggleSort('published_date')} className="inline-flex items-center gap-1 hover:text-[#141517] dark:hover:text-[#F3F2EE] cursor-pointer">
                          Published <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3 py-2.5">
                        <button onClick={() => toggleSort('closing_date')} className="inline-flex items-center gap-1 hover:text-[#141517] dark:hover:text-[#F3F2EE] cursor-pointer">
                          Closing <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3 py-2.5">Value / EMD</th>
                      <th className="px-3 py-2.5">Source</th>
                      <th className="px-3 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027]">
                    {result.items.map((t) => {
                      const checked = selectedIds.has(t.id);
                      return (
                        <tr
                          key={t.id}
                          onClick={() => navigate(`/tenders/${t.id}`)}
                          className={cn(
                            'hover:bg-[#FBFBF9] dark:hover:bg-[#15181E] cursor-pointer transition-colors',
                            checked && 'bg-[#EAF3F0]/45 dark:bg-[#142C24]/30'
                          )}
                        >
                          <td className="px-3 py-3 text-center" onClick={(e) => toggleSelectRow(e, t.id)}>
                            {checked ? (
                              <CheckSquare className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400 mx-auto" />
                            ) : (
                              <Square className="h-3.5 w-3.5 text-[#CECAC0] dark:text-[#333742] mx-auto" />
                            )}
                          </td>
                          <td className="px-3 py-3 max-w-md">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] font-medium text-[#0F4C3A] dark:text-emerald-400">
                                {t.tender_id}
                              </span>
                              <button
                                onClick={(e) => handleQuickBookmark(e, t)}
                                title={t.is_saved ? 'Remove from Bid Pipeline' : 'Save to Bid Pipeline'}
                                className="text-[#888B93] hover:text-[#0F4C3A] cursor-pointer"
                              >
                                {t.is_saved ? (
                                  <BookmarkCheck className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400" />
                                ) : (
                                  <Bookmark className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                            <div className="mt-0.5 font-medium text-[#141517] dark:text-[#F3F2EE] line-clamp-2 leading-snug">
                              {t.title}
                            </div>
                          </td>
                          <td className="px-3 py-3 max-w-[210px]">
                            <div className="text-[#141517] dark:text-[#F3F2EE] truncate">{t.organisation}</div>
                            <div className="text-[11px] text-[#888B93] truncate">
                              {t.location || t.state} · {t.tender_category}
                            </div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px] tabular-nums text-[#5C5F66] dark:text-[#9A9EA8]">
                            {formatDate(t.published_date)}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px] tabular-nums">
                            <div className="text-[#141517] dark:text-[#F3F2EE]">{formatDate(t.closing_date)}</div>
                            <div className="text-[10px] text-[#B45309] dark:text-amber-400">
                              {formatRelativeDeadline(t.closing_date)}
                            </div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px] tabular-nums">
                            <div className="text-[#141517] dark:text-[#F3F2EE]">{formatInr(t.estimated_value_inr)}</div>
                            <div className="text-[10px] text-[#888B93]">EMD: {formatInr(t.emd_amount_inr)}</div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <a
                              href={t.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-[11px] text-[#5C5F66] hover:text-[#0F4C3A] dark:text-[#9A9EA8] dark:hover:text-emerald-400"
                            >
                              {t.source_code === 'tntenders' ? 'tntenders.gov.in' : 'World Bank IN'}
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <StatusBadge status={t.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {result && result.total_pages > 1 && (
            <div className="flex items-center justify-between pt-1">
              <span className="font-mono text-[11px] text-[#888B93] tabular-nums">
                Page {result.page} / {result.total_pages} ({result.total} records)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => updateParam({ page: String(Math.max(1, page - 1)) }, false)}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= result.total_pages}
                  onClick={() => updateParam({ page: String(Math.min(result.total_pages, page + 1)) }, false)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
