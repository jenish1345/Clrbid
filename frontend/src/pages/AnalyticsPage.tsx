import React, { useEffect, useState } from 'react';
import { BarChart3, Info } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import type { AnalyticsResponse, FilterFacets } from '../types';
import { Card, Skeleton } from '../components/ui/Primitives';

const PALETTE = ['#2563EB', '#0F172A', '#0284C7', '#0F766E', '#4F46E5', '#334155', '#64748B'];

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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-blue-600" />
            Procurement Analytics
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            100% computed from retrieved official government tender records — zero fabricated charts
          </p>
        </div>

        {/* Analytics Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All States</option>
            {(facets?.states || []).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All Sectors</option>
            {(facets?.sectors || []).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            title="Published from"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            title="Published to"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 h-8 text-xs cursor-pointer dark:border-slate-700 dark:bg-slate-900">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => setOnlyActive(e.target.checked)}
              className="rounded border-slate-300"
            />
            Active only
          </label>
        </div>
      </div>

      {loading || !data ? (
        <div className="grid lg:grid-cols-2 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-72" />
          ))}
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          {/* 1. Published Over Time */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Tenders Published Over Time</h2>
            <p className="text-xs text-slate-500 mb-4">Daily count by official publication date</p>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.published_over_time} margin={{ top: 5, right: 12, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="anGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563EB" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#2563EB" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  <Area type="monotone" dataKey="count" name="Published" stroke="#2563EB" strokeWidth={2} fill="url(#anGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 2. Upcoming Deadline Trends */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Upcoming Deadline Windows</h2>
            <p className="text-xs text-slate-500 mb-4">Active tenders grouped by days remaining from 31 Dec 2026</p>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.upcoming_deadlines} margin={{ top: 5, right: 12, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="window" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  <Bar dataKey="count" name="Active Tenders" radius={[6, 6, 0, 0]} barSize={34}>
                    {data.upcoming_deadlines.map((_, i) => (
                      <Cell key={i} fill={i <= 1 ? '#D97706' : '#2563EB'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 3. State Distribution */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Distribution by State</h2>
            <p className="text-xs text-slate-500 mb-4">Geographic footprint of retrieved Indian procurement notices</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.by_state.slice(0, 8)} layout="vertical" margin={{ top: 0, right: 16, left: 6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="state" width={115} tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  <Bar dataKey="count" name="Tenders" fill="#0F172A" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 4. Sector Distribution */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Sector-Wise Opportunities</h2>
            <p className="text-xs text-slate-500 mb-4">Breakdown across infrastructure, consultancy, healthcare, water, and IT</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.by_sector.slice(0, 8)} layout="vertical" margin={{ top: 0, right: 16, left: 6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="sector" width={145} tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  <Bar dataKey="count" name="Tenders" radius={[0, 4, 4, 0]} barSize={16}>
                    {data.by_sector.slice(0, 8).map((_, i) => (
                      <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 5. Top Organisations */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Organisation-Wise Activity</h2>
            <p className="text-xs text-slate-500 mb-4">Most active issuing government bodies and agencies</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.by_organisation.slice(0, 7)} layout="vertical" margin={{ top: 0, right: 16, left: 6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="organisation" width={165} tick={{ fontSize: 10, fill: '#475569' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  <Bar dataKey="count" name="Tenders" fill="#0284C7" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 6. Tender Value Distribution (Honest Disclosure) */}
          <Card className="p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Verified Tender Value Distribution</h2>
              <p className="text-xs text-slate-500 mb-4">Only explicitly disclosed INR values are bucketed</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.value_distribution} margin={{ top: 5, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="range" tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                    <Bar dataKey="count" name="Tenders" fill="#475569" radius={[6, 6, 0, 0]} barSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <Info className="h-3.5 w-3.5 text-blue-600 shrink-0 mt-0.5" />
              <span>{data.value_coverage_note}</span>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
