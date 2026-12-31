import React, { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import type { AnalyticsResponse, FilterFacets } from '../types';
import { Card, SectionLabel, Skeleton } from '../components/ui/Primitives';

const STUDIO_SERIES = ['#0F4C3A', '#1E3A5F', '#4A5568', '#B45309', '#2D6A4F', '#64748B', '#888B93'];

export function AnalyticsPage() {
  const [facets, setFacets] = useState<FilterFacets | null>(null);
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [stateFilter, setStateFilter] = useState('');
  const [sectorFilter, setSectorFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [onlyActive, setOnlyActive] = useState(false);

  useEffect(() => {
    api.getFacets().then(setFacets).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .getAnalytics({
        state: stateFilter || undefined,
        sector: sectorFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        only_active: onlyActive,
      })
      .then(setData)
      .finally(() => setLoading(false));
  }, [stateFilter, sectorFilter, dateFrom, dateTo, onlyActive]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#E3E0D7] dark:border-[#22252D]">
        <div>
          <SectionLabel>Pure SQL Aggregations · Reference 31 Dec 2026</SectionLabel>
          <h1 className="mt-1 font-editorial text-[28px] font-medium leading-tight text-[#141517] dark:text-[#F3F2EE]">
            Procurement Analytics Studio
          </h1>
          <p className="mt-1 text-xs text-[#5C5F66] dark:text-[#9A9EA8]">
            Computed directly in SQL via GROUP BY and CASE bucketing — zero fabricated metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="h-8 rounded-md border border-[#E3E0D7] bg-white px-2.5 text-xs dark:border-[#262932] dark:bg-[#111317]"
          >
            <option value="">All States</option>
            {(facets?.states || []).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            aria-label="Filter by sector"
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="h-8 rounded-md border border-[#E3E0D7] bg-white px-2.5 text-xs dark:border-[#262932] dark:bg-[#111317]"
          >
            <option value="">All Sectors</option>
            {(facets?.sectors || []).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <input
            aria-label="Published from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-8 rounded-md border border-[#E3E0D7] bg-white px-2 text-xs font-mono dark:border-[#262932] dark:bg-[#111317]"
          />
          <input
            aria-label="Published to"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-8 rounded-md border border-[#E3E0D7] bg-white px-2 text-xs font-mono dark:border-[#262932] dark:bg-[#111317]"
          />

          <label className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E0D7] bg-white px-2.5 h-8 text-xs cursor-pointer dark:border-[#262932] dark:bg-[#111317]">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => setOnlyActive(e.target.checked)}
              className="accent-[#0F4C3A]"
            />
            Active only
          </label>
        </div>
      </div>

      {loading || !data ? (
        <div className="grid lg:grid-cols-2 gap-5">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-72" />
          ))}
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-5">
          {/* 1. Published Over Time */}
          <Card className="p-5">
            <SectionLabel>Timeline</SectionLabel>
            <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE] mb-4">
              Tenders Published Over Time
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.published_over_time} margin={{ top: 5, right: 12, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#E3E0D7" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#888B93', fontFamily: 'IBM Plex Mono' }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#888B93', fontFamily: 'IBM Plex Mono' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '6px', border: '1px solid #E3E0D7', fontSize: '11px', fontFamily: 'IBM Plex Mono' }} />
                  <Line type="monotone" dataKey="count" name="Published" stroke="#0F4C3A" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 2. Upcoming Deadline Windows */}
          <Card className="p-5">
            <SectionLabel>Submission Horizon</SectionLabel>
            <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE] mb-4">
              Upcoming Deadline Windows
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.upcoming_deadlines} margin={{ top: 5, right: 12, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#E3E0D7" vertical={false} />
                  <XAxis dataKey="window" tick={{ fontSize: 10, fill: '#5C5F66' }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#888B93', fontFamily: 'IBM Plex Mono' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '6px', border: '1px solid #E3E0D7', fontSize: '11px', fontFamily: 'IBM Plex Mono' }} />
                  <Bar dataKey="count" name="Active Tenders" radius={[3, 3, 0, 0]} barSize={32}>
                    {data.upcoming_deadlines.map((_, i) => (
                      <Cell key={i} fill={i <= 1 ? '#B45309' : '#0F4C3A'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 3. State Footprint */}
          <Card className="p-5">
            <SectionLabel>Geography</SectionLabel>
            <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE] mb-4">
              Distribution by Indian State
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.by_state.slice(0, 8)} layout="vertical" margin={{ top: 0, right: 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#E3E0D7" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#888B93', fontFamily: 'IBM Plex Mono' }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="state" width={115} tick={{ fontSize: 11, fill: '#5C5F66' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '6px', border: '1px solid #E3E0D7', fontSize: '11px', fontFamily: 'IBM Plex Mono' }} />
                  <Bar dataKey="count" name="Tenders" fill="#141517" radius={[0, 3, 3, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 4. Sector Distribution */}
          <Card className="p-5">
            <SectionLabel>Domain Mix</SectionLabel>
            <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE] mb-4">
              Sector-Wise Opportunities
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.by_sector.slice(0, 8)} layout="vertical" margin={{ top: 0, right: 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#E3E0D7" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#888B93', fontFamily: 'IBM Plex Mono' }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="sector" width={145} tick={{ fontSize: 11, fill: '#5C5F66' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '6px', border: '1px solid #E3E0D7', fontSize: '11px', fontFamily: 'IBM Plex Mono' }} />
                  <Bar dataKey="count" name="Tenders" radius={[0, 3, 3, 0]} barSize={14}>
                    {data.by_sector.slice(0, 8).map((_, i) => (
                      <Cell key={i} fill={STUDIO_SERIES[i % STUDIO_SERIES.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 5. Top Issuing Agencies */}
          <Card className="p-5">
            <SectionLabel>Buyers</SectionLabel>
            <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE] mb-4">
              Most Active Issuing Organisations
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.by_organisation.slice(0, 7)} layout="vertical" margin={{ top: 0, right: 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#E3E0D7" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#888B93', fontFamily: 'IBM Plex Mono' }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="organisation" width={165} tick={{ fontSize: 10, fill: '#5C5F66' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '6px', border: '1px solid #E3E0D7', fontSize: '11px', fontFamily: 'IBM Plex Mono' }} />
                  <Bar dataKey="count" name="Tenders" fill="#1E3A5F" radius={[0, 3, 3, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 6. Verified Value Distribution */}
          <Card className="p-5 flex flex-col justify-between">
            <div>
              <SectionLabel>Fiscal Transparency</SectionLabel>
              <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE] mb-4">
                Verified Tender Value Distribution
              </h2>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.value_distribution} margin={{ top: 5, right: 12, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="2 4" stroke="#E3E0D7" vertical={false} />
                    <XAxis dataKey="range" tick={{ fontSize: 10, fill: '#5C5F66' }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#888B93', fontFamily: 'IBM Plex Mono' }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '6px', border: '1px solid #E3E0D7', fontSize: '11px', fontFamily: 'IBM Plex Mono' }} />
                    <Bar dataKey="count" name="Tenders" fill="#5C5F66" radius={[3, 3, 0, 0]} barSize={30} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="mt-3 flex items-start gap-2 rounded-md border border-[#E3E0D7] bg-[#FBFBF9] p-2.5 text-[11px] text-[#5C5F66] dark:border-[#252830] dark:bg-[#14161B] dark:text-[#9A9EA8]">
              <Info className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{data.value_coverage_note}</span>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
