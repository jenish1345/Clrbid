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
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  Square,
  X,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { formatDate, formatInr, formatRelativeDeadline } from '../lib/format';
import type { FilterFacets, Tender, TenderListResponse } from '../types';
import { Button, Card, EmptyState, Skeleton, StatusBadge, cn } from '../components/ui/Primitives';

interface ExplorePageProps {
  onSelectTender: (id: number) => void;
  onSavedChanged: () => void;
  onToast: (title: string, description?: string, tone?: 'info' | 'success' | 'error') => void;
}

const DATE_PRESETS = [
  { id: '', label: 'All Dates' },
  { id: 'as_of_ref', label: 'Active as of 31 Dec 2026' },
  { id: 'today', label: 'Published Today' },
  { id: 'last_7d', label: 'Last 7 Days' },
  { id: 'last_30d', label: 'Last 30 Days' },
  { id: 'closing_7d', label: 'Closing in 7 Days' },
];

export default function ExplorePage({ onSelectTender, onSavedChanged, onToast }: ExplorePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [facets, setFacets] = useState<FilterFacets | null>(null);
  const [result, setResult] = useState<TenderListResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [showFilters, setShowFilters] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  // Read filters directly from URL searchParams (bookmarkable & Back/Forward friendly!)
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
    }, 280);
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
    if (sortBy === col) {
      updateParam({ sort_dir: sortDir === 'desc' ? 'asc' : 'desc' });
    } else {
      updateParam({ sort_by: col, sort_dir: 'desc' });
    }
  };

  const handleQuickBookmark = async (e: React.MouseEvent, tender: Tender) => {
    e.stopPropagation();
    try {
      if (tender.is_saved) {
        await api.unsaveTender(tender.id);
        onToast('Removed from Saved Tenders');
      } else {
        await api.saveTender({ tender_db_id: tender.id, application_status: 'saved' });
        onToast('Saved to workspace', tender.tender_id, 'success');
      }
      fetchTenders();
      onSavedChanged();
    } catch (err: any) {
      onToast('Bookmark action failed', err.message, 'error');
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
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Explore Tenders</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            URL-synced search &amp; filtering across verified Indian government opportunities · Reference Date: 31 Dec 2026
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setShowFilters((v) => !v)}>
            <Filter className="h-3.5 w-3.5" />
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-blue-600 px-1.5 text-[10px] text-white tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}>
            <Download className="h-3.5 w-3.5" />
            CSV {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}>
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Excel {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
          </Button>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              onClick={() => setViewMode('table')}
              className={cn(
                'rounded-md p-1.5 cursor-pointer',
                viewMode === 'table' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-500'
              )}
              title="Table view"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={cn(
                'rounded-md p-1.5 cursor-pointer',
                viewMode === 'cards' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-500'
              )}
              title="Card view"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <Card className="p-3.5 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="explore-search"
            aria-label="Search tenders"
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by tender title, Tender ID (e.g. 2026_TIDCO...), organisation, department, keywords, or location…"
            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/50 pl-9 pr-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          {searchInput && (
            <button
              onClick={() => {
                setSearchInput('');
                updateParam({ q: null });
              }}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {DATE_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => updateParam({ date_preset: p.id, pub_from: null, pub_to: null })}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                  datePreset === p.id
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            {loading ? 'Searching…' : `${result?.total ?? 0} verified tender(s) found`}
          </div>
        </div>
      </Card>

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {showFilters && (
          <Card className="w-full lg:w-68 shrink-0 p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">Refine Filters</span>
              <button
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            <div>
              <label htmlFor="f-status" className="block text-[11px] font-medium text-slate-500 mb-1">Tender Status</label>
              <select
                id="f-status"
                value={statusFilter}
                onChange={(e) => {
                  const next = new URLSearchParams(searchParams);
                  next.set('status', e.target.value);
                  next.set('page', '1');
                  setSearchParams(next, { replace: true });
                }}
                className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Statuses (Incl. Historical)</option>
                <option value="open">All Open (Active + Closing Soon)</option>
                <option value="active">Active</option>
                <option value="closing_soon">Closing Soon (≤7d)</option>
                <option value="expired">Closed / Expired</option>
                <option value="awarded">Contract Awarded</option>
              </select>
            </div>

            <div>
              <label htmlFor="f-state" className="block text-[11px] font-medium text-slate-500 mb-1">State / UT</label>
              <select
                id="f-state"
                value={stateFilter}
                onChange={(e) => updateParam({ state: e.target.value })}
                className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All States</option>
                {(facets?.states || []).map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="f-district" className="block text-[11px] font-medium text-slate-500 mb-1">District</label>
              <select
                id="f-district"
                value={districtFilter}
                onChange={(e) => updateParam({ district: e.target.value })}
                className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Districts</option>
                {(facets?.districts || []).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="f-sector" className="block text-[11px] font-medium text-slate-500 mb-1">Sector</label>
              <select
                id="f-sector"
                value={sectorFilter}
                onChange={(e) => updateParam({ sector: e.target.value })}
                className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Sectors</option>
                {(facets?.sectors || []).map((sec) => (
                  <option key={sec} value={sec}>{sec}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="f-cat" className="block text-[11px] font-medium text-slate-500 mb-1">Tender Category</label>
              <select
                id="f-cat"
                value={categoryFilter}
                onChange={(e) => updateParam({ category: e.target.value })}
                className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Categories</option>
                {(facets?.categories || []).map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="f-source" className="block text-[11px] font-medium text-slate-500 mb-1">Source Portal</label>
              <select
                id="f-source"
                value={sourceFilter}
                onChange={(e) => updateParam({ source_code: e.target.value })}
                className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Connected Sources</option>
                <option value="tntenders">Tamil Nadu e-Procurement</option>
                <option value="worldbank_india">World Bank India Procurement</option>
              </select>
            </div>

            <div>
              <label htmlFor="f-org" className="block text-[11px] font-medium text-slate-500 mb-1">Organisation</label>
              <input
                id="f-org"
                type="text"
                value={orgFilter}
                onChange={(e) => updateParam({ organisation: e.target.value })}
                placeholder="e.g. TIDCO, CoC, MAWS"
                className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="border-t border-slate-100 pt-3 dark:border-slate-800 space-y-2">
              <div className="text-[11px] font-medium text-slate-500">Published Date Range</div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  aria-label="Published from"
                  type="date"
                  value={pubFrom}
                  onChange={(e) => updateParam({ pub_from: e.target.value, date_preset: null })}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  aria-label="Published to"
                  type="date"
                  value={pubTo}
                  onChange={(e) => updateParam({ pub_to: e.target.value, date_preset: null })}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="text-[11px] font-medium text-slate-500 pt-1">Closing Date Range</div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  aria-label="Closing from"
                  type="date"
                  value={closeFrom}
                  onChange={(e) => updateParam({ close_from: e.target.value })}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  aria-label="Closing to"
                  type="date"
                  value={closeTo}
                  onChange={(e) => updateParam({ close_to: e.target.value })}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>
          </Card>
        )}

        <div className="flex-1 min-w-0 space-y-3 w-full">
          {loading ? (
            <Card className="p-4 space-y-3">
              {[...Array(8)].map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </Card>
          ) : !result || result.items.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Search className="h-5 w-5" />}
                title="No matching tenders found"
                description="Try adjusting your search keywords, state, sector, or status filter (e.g. include historical records)."
                action={
                  <Button variant="secondary" size="sm" onClick={resetAllFilters}>
                    Reset all filters
                  </Button>
                }
              />
            </Card>
          ) : viewMode === 'table' ? (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                    <tr>
                      <th className="w-9 px-3 py-2.5 text-center">Sel</th>
                      <th className="px-3 py-2.5">
                        <button onClick={() => toggleSort('title')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                          Tender Title &amp; ID <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3 py-2.5">
                        <button onClick={() => toggleSort('organisation')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                          Organisation / Location <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3 py-2.5">
                        <button onClick={() => toggleSort('published_date')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                          Published <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3 py-2.5">
                        <button onClick={() => toggleSort('closing_date')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                          Closing <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3 py-2.5">Value / EMD</th>
                      <th className="px-3 py-2.5">Category &amp; Source</th>
                      <th className="px-3 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {result.items.map((t) => {
                      const checked = selectedIds.has(t.id);
                      return (
                        <tr
                          key={t.id}
                          onClick={() => onSelectTender(t.id)}
                          className={cn(
                            'hover:bg-blue-50/35 dark:hover:bg-slate-800/50 cursor-pointer transition-colors',
                            checked && 'bg-blue-50/45 dark:bg-blue-950/20'
                          )}
                        >
                          <td className="px-3 py-3 text-center" onClick={(e) => toggleSelectRow(e, t.id)}>
                            {checked ? (
                              <CheckSquare className="h-4 w-4 text-blue-600 mx-auto" />
                            ) : (
                              <Square className="h-4 w-4 text-slate-300 dark:text-slate-600 mx-auto" />
                            )}
                          </td>
                          <td className="px-3 py-3 max-w-sm">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] font-medium text-blue-600 dark:text-blue-400">
                                {t.tender_id}
                              </span>
                              <button
                                onClick={(e) => handleQuickBookmark(e, t)}
                                title={t.is_saved ? 'Remove bookmark' : 'Save tender'}
                                className="text-slate-400 hover:text-blue-600 cursor-pointer"
                              >
                                {t.is_saved ? (
                                  <BookmarkCheck className="h-3.5 w-3.5 text-blue-600" />
                                ) : (
                                  <Bookmark className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                            <div className="mt-0.5 font-medium text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                              {t.title}
                            </div>
                          </td>
                          <td className="px-3 py-3 max-w-[210px]">
                            <div className="font-medium text-slate-800 dark:text-slate-200 truncate">{t.organisation}</div>
                            <div className="text-[11px] text-slate-500 truncate">{t.location || t.state}</div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                            {formatDate(t.published_date)}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                            <div className="font-medium text-slate-900 dark:text-slate-100">{formatDate(t.closing_date)}</div>
                            <div className="text-[11px] text-amber-700 dark:text-amber-400">
                              {formatRelativeDeadline(t.closing_date)}
                            </div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                            <div className="text-slate-800 dark:text-slate-200">{formatInr(t.estimated_value_inr)}</div>
                            <div className="text-[11px] text-slate-400">EMD: {formatInr(t.emd_amount_inr)}</div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="font-medium text-slate-700 dark:text-slate-200">{t.tender_category}</div>
                            <a
                              href={t.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline dark:text-blue-400"
                            >
                              {t.source_code === 'tntenders' ? 'tntenders.gov.in' : 'World Bank India'}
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
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {result.items.map((t) => (
                <Card
                  key={t.id}
                  onClick={() => onSelectTender(t.id)}
                  className="p-4 hover:border-blue-300 dark:hover:border-blue-800 cursor-pointer transition-all flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">{t.tender_id}</span>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={t.status} />
                        <button onClick={(e) => handleQuickBookmark(e, t)} className="p-1 text-slate-400 hover:text-blue-600 cursor-pointer">
                          {t.is_saved ? <BookmarkCheck className="h-4 w-4 text-blue-600" /> : <Bookmark className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                      {t.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 truncate">{t.organisation} · {t.location || t.state}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-[11px] dark:border-slate-800">
                    <div>
                      <div className="text-slate-400">Published</div>
                      <div className="font-medium tabular-nums text-slate-700 dark:text-slate-200">{formatDate(t.published_date)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Closes</div>
                      <div className="font-medium tabular-nums text-slate-900 dark:text-white">{formatDate(t.closing_date)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Value</div>
                      <div className="font-medium tabular-nums text-slate-700 dark:text-slate-200">{formatInr(t.estimated_value_inr)}</div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {result && result.total_pages > 1 && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-slate-500 tabular-nums">
                Page {result.page} of {result.total_pages} ({result.total} total)
              </span>
              <div className="flex items-center gap-1.5">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => updateParam({ page: String(Math.max(1, page - 1)) }, false)}>
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <Button variant="secondary" size="sm" disabled={page >= result.total_pages} onClick={() => updateParam({ page: String(Math.min(result.total_pages, page + 1)) }, false)}>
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
