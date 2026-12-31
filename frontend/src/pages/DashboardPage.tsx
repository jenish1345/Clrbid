import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  ExternalLink,
  Search,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  daysUntilDeadline,
  formatDate,
  formatInr,
  formatRelativeDeadline,
  sourceModeLabel,
} from '../lib/format';
import type { DashboardOverview } from '../types';
import { Button, Card, SectionLabel, Skeleton, StatusBadge, cn } from '../components/ui/Primitives';

interface DashboardPageProps {
  data: DashboardOverview | null;
  loading: boolean;
  onExploreWithFilter: (preset: Record<string, string>) => void;
}

export function DashboardPage({ data, loading, onExploreWithFilter }: DashboardPageProps) {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-96" />
        <Skeleton className="h-24 w-full" />
        <div className="grid lg:grid-cols-12 gap-6">
          <Skeleton className="h-96 lg:col-span-8" />
          <Skeleton className="h-96 lg:col-span-4" />
        </div>
      </div>
    );
  }

  const connectedSources = data.sources.filter((s) => s.status === 'healthy' || s.status === 'partial').length;
  const urgentTenders = [...data.recent_tenders]
    .filter((t) => t.closing_date)
    .sort((a, b) => new Date(a.closing_date!).getTime() - new Date(b.closing_date!).getTime())
    .slice(0, 5);

  const ledgerMetrics = [
    {
      label: 'Active Opportunities',
      value: data.total_active_tenders.toLocaleString('en-IN'),
      detail: `${data.total_tenders} total verified`,
      onClick: () => onExploreWithFilter({ status: 'open' }),
    },
    {
      label: 'Published (7 Days)',
      value: data.newly_published_7d.toLocaleString('en-IN'),
      detail: '24–31 Dec 2026',
      onClick: () => onExploreWithFilter({ date_preset: 'last_7d' }),
    },
    {
      label: 'Closing ≤ 7 Days',
      value: data.closing_within_7_days.toLocaleString('en-IN'),
      detail: 'Priority bid window',
      accent: 'text-[#B45309] dark:text-amber-400',
      onClick: () => onExploreWithFilter({ date_preset: 'closing_7d' }),
    },
    {
      label: 'Closing Today',
      value: data.closing_today.toLocaleString('en-IN'),
      detail: '31 Dec 2026 cutoff',
      onClick: () => onExploreWithFilter({ status: 'closing_soon' }),
    },
    {
      label: 'Verified Value',
      value: data.verified_total_value_inr ? formatInr(data.verified_total_value_inr) : 'Undisclosed',
      detail:
        data.verified_value_count > 0
          ? `${data.verified_value_count} NIT-verified`
          : 'Upload NIT PDF to populate',
      onClick: () => onExploreWithFilter({ status: 'open' }),
    },
  ];

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onExploreWithFilter({ q: searchTerm.trim(), status: 'open' });
  };

  return (
    <div className="space-y-7">
      {/* Editorial Briefing Masthead */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E3E0D7] dark:border-[#22252D]">
        <div>
          <SectionLabel>Daily Procurement Briefing · 31 December 2026</SectionLabel>
          <h1 className="mt-1.5 font-editorial text-[30px] sm:text-[34px] font-medium leading-[1.12] text-[#141517] dark:text-[#F3F2EE]">
            Indian public tender command centre.
          </h1>
          <p className="mt-1.5 text-xs text-[#5C5F66] dark:text-[#9A9EA8]">
            Tracking <strong className="font-semibold text-[#141517] dark:text-[#F3F2EE] tabular-nums">{data.total_active_tenders}</strong> active
            notices across <strong className="font-semibold text-[#141517] dark:text-[#F3F2EE]">{data.state_distribution.length}+</strong> Indian
            states · {connectedSources} of {data.sources.length} official portal connectors active · Zero fabricated records.
          </p>
        </div>

        <form onSubmit={handleQuickSearch} className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#888B93]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter by ID, agency, or keyword…"
              aria-label="Quick tender search"
              className="h-9 w-full rounded-md border border-[#E3E0D7] bg-white pl-8 pr-3 text-xs text-[#141517] placeholder:text-[#888B93] focus:border-[#0F4C3A] focus:outline-none dark:border-[#262932] dark:bg-[#111317] dark:text-[#F3F2EE]"
            />
          </div>
          <Button type="submit" variant="primary" size="md">
            Search
          </Button>
          <Button type="button" variant="secondary" size="md" onClick={() => navigate('/copilot')}>
            <Sparkles className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400" />
            <span className="hidden sm:inline">Ask Copilot</span>
          </Button>
        </form>
      </div>

      {/* Institutional Single-Band KPI Ledger (No repetitive floating boxes) */}
      <div className="rounded-lg border border-[#E3E0D7] bg-white dark:border-[#22252D] dark:bg-[#111317] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#E3E0D7] dark:divide-[#22252D] overflow-hidden">
        {ledgerMetrics.map((m) => (
          <button
            key={m.label}
            onClick={m.onClick}
            className="p-4.5 text-left hover:bg-[#FBFBF9] dark:hover:bg-[#15181E] transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#5C5F66] dark:text-[#9A9EA8]">{m.label}</span>
              <ArrowUpRight className="h-3 w-3 text-[#888B93] opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <div
              className={cn(
                'mt-2 font-mono text-[24px] font-semibold tracking-tight tabular-nums leading-none text-[#141517] dark:text-[#F3F2EE]',
                m.accent
              )}
            >
              {m.value}
            </div>
            <div className="mt-1.5 text-[11px] text-[#888B93] truncate">{m.detail}</div>
          </button>
        ))}
      </div>

      {/* Asymmetric 2-Column Editorial Workspace */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 8 COLUMNS: Priority Radar + Velocity Chart + Recent Feed */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Priority Closing Queue */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E3E0D7] dark:border-[#22252D]">
              <div>
                <SectionLabel>Submission Watch</SectionLabel>
                <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">
                  Nearest Active Deadlines
                </h2>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onExploreWithFilter({ date_preset: 'closing_7d' })}>
                All closing soon <ArrowRight className="h-3 w-3" />
              </Button>
            </div>
            <div className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027]">
              {urgentTenders.map((t) => {
                const days = daysUntilDeadline(t.closing_date) ?? 30;
                const urgencyPct = Math.max(8, Math.min(100, Math.round((1 - Math.min(days, 30) / 30) * 100)));
                return (
                  <div
                    key={t.id}
                    onClick={() => navigate(`/tenders/${t.id}`)}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FBFBF9] dark:hover:bg-[#15181E] cursor-pointer transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-medium text-[#0F4C3A] dark:text-emerald-400">
                          {t.tender_id}
                        </span>
                        <span className="text-[11px] text-[#888B93]">·</span>
                        <span className="text-[11px] text-[#5C5F66] dark:text-[#9A9EA8] truncate">
                          {t.organisation} ({t.state})
                        </span>
                      </div>
                      <div className="mt-1 text-[13px] font-medium text-[#141517] dark:text-[#F3F2EE] line-clamp-1">
                        {t.title}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="w-28">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                          <span className={days <= 7 ? 'text-[#B45309] font-semibold' : 'text-[#5C5F66]'}>
                            {formatRelativeDeadline(t.closing_date)}
                          </span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-[#EFEDE7] dark:bg-[#22252D] overflow-hidden">
                          <div
                            className={cn('h-full rounded-full', days <= 7 ? 'bg-[#B45309]' : 'bg-[#0F4C3A]')}
                            style={{ width: `${urgencyPct}%` }}
                          />
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-[#5C5F66] dark:text-[#9A9EA8] tabular-nums w-20 text-right">
                        {formatDate(t.closing_date)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* 30-Day Publication Velocity (Restrained monochrome-pine line chart) */}
          <Card className="p-5">
            <div className="flex items-end justify-between mb-4">
              <div>
                <SectionLabel>Publication Cadence</SectionLabel>
                <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">
                  30-Day Verified Tender Volume
                </h2>
              </div>
              <span className="font-mono text-[11px] text-[#888B93]">01 Dec – 31 Dec 2026</span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.activity_series} margin={{ top: 6, right: 10, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#E3E0D7" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: '#888B93', fontFamily: 'IBM Plex Mono' }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={22}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: '#888B93', fontFamily: 'IBM Plex Mono' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '6px',
                      border: '1px solid #E3E0D7',
                      backgroundColor: '#FFFFFF',
                      fontSize: '11px',
                      fontFamily: 'IBM Plex Mono',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="published"
                    name="Published"
                    stroke="#0F4C3A"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, fill: '#0F4C3A' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Latest Active Notices Table */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E3E0D7] dark:border-[#22252D]">
              <div>
                <SectionLabel>Live Registry</SectionLabel>
                <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">
                  Recently Published Active Notices
                </h2>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onExploreWithFilter({ status: 'open' })}>
                Open Explorer ({data.total_active_tenders}) <ArrowRight className="h-3 w-3" />
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E3E0D7] bg-[#FBFBF9] text-[10px] font-semibold uppercase tracking-[0.07em] text-[#888B93] dark:border-[#22252D] dark:bg-[#14161B]">
                  <tr>
                    <th className="px-5 py-2.5">Notice / Tender ID</th>
                    <th className="px-4 py-2.5">Agency &amp; State</th>
                    <th className="px-4 py-2.5">Published</th>
                    <th className="px-4 py-2.5">Closing</th>
                    <th className="px-4 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027]">
                  {data.recent_tenders.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => navigate(`/tenders/${t.id}`)}
                      className="hover:bg-[#FBFBF9] dark:hover:bg-[#15181E] cursor-pointer transition-colors"
                    >
                      <td className="px-5 py-3 max-w-sm">
                        <div className="font-mono text-[11px] text-[#0F4C3A] dark:text-emerald-400">{t.tender_id}</div>
                        <div className="mt-0.5 font-medium text-[#141517] dark:text-[#F3F2EE] line-clamp-1">
                          {t.title}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-[200px]">
                        <div className="text-[#141517] dark:text-[#F3F2EE] truncate">{t.organisation}</div>
                        <div className="text-[11px] text-[#888B93]">{t.state}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] tabular-nums text-[#5C5F66] dark:text-[#9A9EA8]">
                        {formatDate(t.published_date)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] tabular-nums text-[#141517] dark:text-[#F3F2EE]">
                        {formatDate(t.closing_date)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <StatusBadge status={t.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* RIGHT 4 COLUMNS: State Ledger + Sector Breakdown + Portal Compliance */}
        <div className="lg:col-span-4 space-y-6">
          {/* State Footprint Ledger */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <SectionLabel>Geography</SectionLabel>
                <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">Active by State</h2>
              </div>
              <button
                onClick={() => navigate('/analytics')}
                className="text-[11px] font-medium text-[#0F4C3A] hover:underline dark:text-emerald-400 cursor-pointer"
              >
                Full analytics
              </button>
            </div>
            <div className="space-y-2.5">
              {data.state_distribution.slice(0, 7).map((row) => {
                const max = data.state_distribution[0]?.count || 1;
                const width = Math.max(6, Math.round((row.count / max) * 100));
                return (
                  <button
                    key={row.state}
                    onClick={() => onExploreWithFilter({ state: row.state, status: 'open' })}
                    className="w-full text-left group cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-[#141517] group-hover:text-[#0F4C3A] dark:text-[#F3F2EE] dark:group-hover:text-emerald-400 transition-colors truncate">
                        {row.state}
                      </span>
                      <span className="font-mono text-[11px] font-medium tabular-nums text-[#5C5F66] dark:text-[#9A9EA8]">
                        {row.count}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-[#EFEDE7] dark:bg-[#22252D] overflow-hidden">
                      <div className="h-full bg-[#0F4C3A] dark:bg-emerald-500" style={{ width: `${width}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Sector Ledger */}
          <Card className="p-5">
            <div className="mb-3.5">
              <SectionLabel>Sector Composition</SectionLabel>
              <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">Top Procurement Sectors</h2>
            </div>
            <div className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027]">
              {data.sector_distribution.slice(0, 7).map((s) => (
                <button
                  key={s.sector}
                  onClick={() => onExploreWithFilter({ sector: s.sector, status: 'open' })}
                  className="w-full py-2 flex items-center justify-between text-xs hover:text-[#0F4C3A] dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  <span className="truncate text-left">{s.sector}</span>
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-[#5C5F66] dark:text-[#9A9EA8] ml-2">
                    {s.count}
                  </span>
                </button>
              ))}
            </div>
          </Card>

          {/* Official Portal Health & Compliance Strip */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E3E0D7] dark:border-[#22252D]">
              <div>
                <SectionLabel>Data Provenance</SectionLabel>
                <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">
                  Official Portal Connectors
                </h2>
              </div>
              <button
                onClick={() => navigate('/settings')}
                className="text-[11px] font-medium text-[#0F4C3A] hover:underline dark:text-emerald-400 cursor-pointer"
              >
                Manage
              </button>
            </div>
            <div className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027]">
              {data.sources.map((src) => {
                const badge = sourceModeLabel(src.integration_mode);
                return (
                  <div key={src.code} className="px-5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <a
                        href={src.portal_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[#141517] hover:text-[#0F4C3A] dark:text-[#F3F2EE] dark:hover:text-emerald-400 inline-flex items-center gap-1 truncate max-w-full"
                      >
                        <span className="truncate">{src.name.split('(')[0].trim()}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0 text-[#888B93]" />
                      </a>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className={cn('rounded border px-1.5 py-0 text-[9px] font-medium', badge.tone)}>
                          {badge.label}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-[#5C5F66] dark:text-[#9A9EA8] shrink-0">
                      {src.record_count}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="px-5 py-2.5 bg-[#FBFBF9] dark:bg-[#14161B] border-t border-[#E3E0D7] dark:border-[#22252D] text-[10px] text-[#888B93] flex items-center gap-1.5">
              <Clock className="h-3 w-3 shrink-0" />
              <span>Honours robots.txt (IREPS) &amp; CAPTCHA gates across all Indian portals.</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
