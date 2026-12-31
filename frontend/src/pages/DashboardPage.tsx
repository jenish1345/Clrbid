import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Clock,
  Database,
  ExternalLink,
  FileCheck2,
  Flame,
  IndianRupee,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDate, formatInr, formatRelativeDeadline, sourceModeLabel } from '../lib/format';
import type { DashboardOverview } from '../types';
import { Button, Card, Skeleton, StatusBadge, cn } from '../components/ui/Primitives';

interface DashboardPageProps {
  data: DashboardOverview | null;
  loading: boolean;
  syncing: boolean;
  onSyncNow: () => void;
  onSelectTender: (id: number) => void;
  onExploreWithFilter: (preset: Record<string, string>) => void;
  onOpenAi: () => void;
}

const QUICK_CHIPS: { label: string; filter: Record<string, string> }[] = [
  { label: 'Tamil Nadu Open', filter: { state: 'Tamil Nadu', status: 'open' } },
  { label: 'Consultancy & DPR', filter: { category: 'Consultancy', status: 'open' } },
  { label: 'Closing ≤ 7 Days', filter: { date_preset: 'closing_7d' } },
  { label: 'Healthcare', filter: { sector: 'Healthcare & Medical', status: 'open' } },
  { label: 'Water & Sanitation', filter: { sector: 'Water & Sanitation', status: 'open' } },
  { label: 'IT & e-Governance', filter: { sector: 'IT & e-Governance', status: 'open' } },
];

export function DashboardPage({
  data,
  loading,
  syncing,
  onSyncNow,
  onSelectTender,
  onExploreWithFilter,
  onOpenAi,
}: DashboardPageProps) {
  const [heroSearch, setHeroSearch] = useState('');

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-52 w-full rounded-3xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-4">
          <Skeleton className="h-72 lg:col-span-2" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  const connectedCount = data.sources.filter((s) => s.status === 'healthy' || s.status === 'partial').length;

  const kpis = [
    {
      label: 'Active Opportunities',
      value: data.total_active_tenders.toLocaleString('en-IN'),
      sub: `of ${data.total_tenders} verified notices`,
      icon: FileCheck2,
      iconBg: 'bg-[#E4EEFA] text-[#002046] dark:bg-blue-950/70 dark:text-blue-300',
      onClick: () => onExploreWithFilter({ status: 'open' }),
    },
    {
      label: 'Newly Published (7d)',
      value: data.newly_published_7d.toLocaleString('en-IN'),
      sub: '24 Dec – 31 Dec 2026',
      icon: TrendingUp,
      iconBg: 'bg-[#E2F3EA] text-[#0D5B37] dark:bg-emerald-950/70 dark:text-emerald-300',
      onClick: () => onExploreWithFilter({ date_preset: 'last_7d' }),
    },
    {
      label: 'Closing Today',
      value: data.closing_today.toLocaleString('en-IN'),
      sub: 'Deadline: 31 Dec 2026',
      icon: Flame,
      iconBg: 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
      onClick: () => onExploreWithFilter({ status: 'closing_soon' }),
    },
    {
      label: 'Closing Within 7 Days',
      value: data.closing_within_7_days.toLocaleString('en-IN'),
      sub: 'Priority bid window',
      icon: Clock,
      iconBg: 'bg-[#FBF1D8] text-[#7C4A03] dark:bg-amber-950/70 dark:text-amber-300',
      onClick: () => onExploreWithFilter({ date_preset: 'closing_7d' }),
    },
    {
      label: 'Verified Tender Value',
      value: data.verified_total_value_inr ? formatInr(data.verified_total_value_inr) : 'Not Disclosed',
      sub:
        data.verified_value_count > 0
          ? `${data.verified_value_count} NIT-verified value(s)`
          : 'Upload NIT PDF to verify',
      icon: IndianRupee,
      iconBg: 'bg-[#EAF2FB] text-[#243A61] dark:bg-slate-800 dark:text-slate-300',
      onClick: () => onExploreWithFilter({ status: 'open' }),
    },
  ];

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onExploreWithFilter({ q: heroSearch.trim(), status: 'open' });
  };

  return (
    <div className="space-y-6">
      {/* Signature ClearBid Deep Royal Navy Executive Command Hero */}
      <section className="cb-hero-grid relative overflow-hidden rounded-3xl border border-[#243A61]/50 p-6 sm:p-8 text-white shadow-[0_20px_50px_-24px_rgba(0,32,70,0.65)]">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-sky-100 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Live India Procurement Intelligence</span>
              <span className="text-white/30">•</span>
              <span>As of 31 Dec 2026</span>
              <span className="text-white/30">•</span>
              <span>{connectedCount}/{data.sources.length} Portals Active</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
              Decode tenders. Check fitment.{' '}
              <span className="text-sky-300">Win Indian government bids faster.</span>
            </h1>

            <p className="text-xs sm:text-sm text-slate-300/95 leading-relaxed max-w-xl">
              Every active opportunity across official Indian portals in one refined workspace — with page-cited NIT PDF
              extraction, explainable fitment scoring, and zero fabricated records.
            </p>

            {/* Instant Hero Discovery Search */}
            <form onSubmit={handleHeroSearch} className="pt-1 flex flex-col sm:flex-row gap-2 max-w-xl">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search by keyword, Tender ID, agency (e.g. TIDCO, DPR, CITIIS)…"
                  className="h-11 w-full rounded-xl border border-white/15 bg-white/95 pl-10 pr-4 text-xs text-[#0D1B33] placeholder:text-slate-400 shadow-sm focus:border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
                />
              </div>
              <button
                type="submit"
                className="h-11 px-5 rounded-xl bg-sky-400 hover:bg-sky-300 text-[#002046] font-semibold text-xs inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer shrink-0"
              >
                Explore Tenders
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </form>

            {/* Quick Discovery Chips */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  onClick={() => onExploreWithFilter(chip.filter)}
                  className="rounded-full border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-medium text-sky-100 hover:bg-white/18 hover:border-white/30 transition-all cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Frosted Telemetry Panel */}
          <div className="w-full lg:w-80 rounded-2xl border border-white/15 bg-white/8 p-4 backdrop-blur-md space-y-3 shrink-0">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Pipeline Freshness
              </span>
              <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                Healthy
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-white/8 p-2.5 border border-white/10">
                <div className="text-[10px] text-sky-200/80">Last Sync</div>
                <div className="mt-0.5 font-semibold tabular-nums text-white">
                  {formatDate(data.last_synced_at, true)}
                </div>
              </div>
              <div className="rounded-xl bg-white/8 p-2.5 border border-white/10">
                <div className="text-[10px] text-sky-200/80">States Covered</div>
                <div className="mt-0.5 font-semibold tabular-nums text-white">
                  {data.state_distribution.length}+ States
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={onSyncNow}
                disabled={syncing}
                className="flex-1 h-9 rounded-xl border border-white/20 bg-white/10 hover:bg-white/18 text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
                {syncing ? 'Syncing…' : 'Sync Live'}
              </button>
              <button
                onClick={onOpenAi}
                className="flex-1 h-9 rounded-xl bg-white text-[#002046] hover:bg-[#EAF2FB] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                AI Copilot
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card
              key={k.label}
              onClick={k.onClick}
              className="p-4.5 cursor-pointer hover:-translate-y-0.5 hover:border-[#002046]/25 hover:shadow-[0_12px_28px_-14px_rgba(0,32,70,0.2)] dark:hover:border-slate-700 group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#243A61] dark:text-slate-400">{k.label}</span>
                <div className={cn('flex h-8 w-8 items-center justify-center rounded-xl', k.iconBg)}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 font-display text-2xl font-bold tracking-tight tabular-nums text-[#002046] dark:text-white">
                {k.value}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span className="truncate">{k.sub}</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 text-[#002046] dark:text-blue-400" />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Primary Analytics Row */}
      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#002046] dark:text-white flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#002046] dark:text-blue-400" />
                Tender Publication Velocity (30-Day Window)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verified daily publications from 01 Dec 2026 through 31 Dec 2026
              </p>
            </div>
            <span className="rounded-full bg-[#EAF2FB] border border-[#DCE6F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#002046] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300">
              Pure SQL
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.activity_series} margin={{ top: 6, right: 12, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="cbNavyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#002046" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#002046" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4EEFA" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} minTickGap={18} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #DCE6F4',
                    fontSize: '12px',
                    boxShadow: '0 8px 24px -8px rgba(0,32,70,0.16)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="published"
                  name="Tenders Published"
                  stroke="#002046"
                  strokeWidth={2.2}
                  fill="url(#cbNavyGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#002046] dark:text-white">Active Tenders by State</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Geographic footprint across India</p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.state_distribution.slice(0, 7)}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E4EEFA" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} />
                <YAxis
                  type="category"
                  dataKey="state"
                  width={108}
                  tick={{ fontSize: 11, fill: '#243A61' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #DCE6F4', fontSize: '12px' }} />
                <Bar dataKey="count" name="Active Tenders" fill="#243A61" radius={[0, 6, 6, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Sector Opportunities Grid */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-bold text-[#002046] dark:text-white">Sector-Wise Opportunities</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any sector to jump straight into pre-filtered active tenders
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onExploreWithFilter({ status: 'open' })}>
            Browse all sectors
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {data.sector_distribution.slice(0, 8).map((s) => {
            const max = data.sector_distribution[0]?.count || 1;
            const pct = Math.max(10, Math.round((s.count / max) * 100));
            return (
              <button
                key={s.sector}
                onClick={() => onExploreWithFilter({ sector: s.sector, status: 'open' })}
                className="text-left rounded-xl border border-[#DCE6F4] bg-[#F3F7FC]/55 p-3.5 hover:bg-white hover:border-[#002046]/30 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-blue-800 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-[#0D1B33] dark:text-slate-200 truncate">{s.sector}</span>
                  <span className="font-mono font-bold tabular-nums text-[#002046] dark:text-blue-300 ml-2">
                    {s.count}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#DCE6F4]/80 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#002046] dark:bg-blue-500 group-hover:bg-blue-600 transition-colors"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Recent Active Tenders Table */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#DCE6F4] px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-[#002046] dark:text-white">Latest Active Opportunities</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any row to inspect notice details, upload NIT PDFs, or score fitment
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => onExploreWithFilter({ status: 'open' })}>
            View all {data.total_active_tenders}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DCE6F4] bg-[#F3F7FC]/80 text-[11px] font-semibold uppercase tracking-wider text-[#243A61] dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Tender / Reference</th>
                <th className="px-4 py-3">Issuing Agency &amp; State</th>
                <th className="px-4 py-3">Published</th>
                <th className="px-4 py-3">Submission Deadline</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAF2FB] dark:divide-slate-800/80">
              {data.recent_tenders.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => onSelectTender(t.id)}
                  className="hover:bg-[#F3F7FC]/90 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <td className="px-5 py-3.5 max-w-md">
                    <div className="font-mono text-[11px] font-semibold text-[#002046] dark:text-blue-400">
                      {t.tender_id}
                    </div>
                    <div className="mt-0.5 font-medium text-[#0D1B33] dark:text-slate-100 line-clamp-1">{t.title}</div>
                  </td>
                  <td className="px-4 py-3.5 max-w-[230px]">
                    <div className="font-medium text-[#0D1B33] dark:text-slate-200 truncate">{t.organisation}</div>
                    <div className="text-[11px] text-slate-500">
                      {t.state} · {t.sector}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                    {formatDate(t.published_date)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                    <div className="font-semibold text-[#0D1B33] dark:text-slate-100">{formatDate(t.closing_date)}</div>
                    <div className="text-[11px] font-medium text-[#7C4A03] dark:text-amber-400">
                      {formatRelativeDeadline(t.closing_date)}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-[#243A61] dark:text-slate-300 font-medium">
                    {t.source_code === 'tntenders' ? 'TN e-Procurement' : 'World Bank India'}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <StatusBadge status={t.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Official Data Sources & Compliance Matrix */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#DCE6F4] px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-[#002046] dark:text-white flex items-center gap-2">
              <Database className="h-4 w-4 text-[#002046] dark:text-blue-400" />
              Official Indian Portal Connectors &amp; Compliance Registry
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Full source provenance respecting robots.txt, CAPTCHA controls, and official API policies
            </p>
          </div>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-px bg-[#DCE6F4]/70 dark:bg-slate-800">
          {data.sources.map((src) => {
            const badge = sourceModeLabel(src.integration_mode);
            return (
              <div key={src.code} className="bg-white p-4.5 dark:bg-[#0F172A] flex flex-col justify-between gap-3 hover:bg-[#F3F7FC]/40 transition-colors">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold', badge.tone)}>
                      {badge.label}
                    </span>
                    <span className="text-[11px] font-mono font-bold tabular-nums text-[#002046] dark:text-slate-300">
                      {src.record_count} recs
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-xs font-bold text-[#0D1B33] dark:text-white leading-snug">
                    {src.name}
                  </h3>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                    {src.robots_policy}
                  </p>
                </div>
                <a
                  href={src.portal_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#002046] hover:text-blue-600 dark:text-blue-400"
                >
                  Official portal
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
