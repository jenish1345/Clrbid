import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  FileUp,
  Moon,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, sourceModeLabel } from '../lib/format';
import type { BusinessProfile, DataSource, ImportResult, SyncRun } from '../types';
import { Button, Card, Skeleton, cn } from '../components/ui/Primitives';

interface SettingsPageProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSyncComplete: () => void;
  onToast: (title: string, description?: string, tone?: 'info' | 'success' | 'error') => void;
}

export default function SettingsPage({ darkMode, onToggleDarkMode, onSyncComplete, onToast }: SettingsPageProps) {
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [sources, setSources] = useState<DataSource[]>([]);
  const [syncRuns, setSyncRuns] = useState<SyncRun[]>([]);
  const [aiStatus, setAiStatus] = useState<{ gemini_configured: boolean; model: string } | null>(null);
  const [scheduler, setScheduler] = useState<{ enabled: boolean; interval_hours: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingCode, setSyncingCode] = useState<string | null>(null);

  // Portal Importer state
  const [importSource, setImportSource] = useState('tntenders');
  const [importing, setImporting] = useState(false);
  const [lastImport, setLastImport] = useState<ImportResult | null>(null);

  const loadAll = () => {
    setLoading(true);
    Promise.all([
      api.getBusinessProfile(),
      api.listSources(),
      api.listSyncRuns(),
      api.getAiStatus(),
      api.getSchedulerStatus(),
    ])
      .then(([p, s, runs, ai, sch]) => {
        setProfile(p);
        setSources(s);
        setSyncRuns(runs);
        setAiStatus(ai);
        setScheduler(sch);
      })
      .catch((err) => onToast('Failed to load settings', err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      const updated = await api.updateBusinessProfile({
        company_name: profile.company_name,
        sectors: profile.sectors,
        preferred_states: profile.preferred_states,
        capabilities: profile.capabilities,
        annual_turnover_lakhs: Number(profile.annual_turnover_lakhs),
        max_emd_budget_lakhs: Number(profile.max_emd_budget_lakhs),
        certifications: profile.certifications,
      });
      setProfile(updated);
      onToast('Business profile saved', 'AI relevance scoring now uses your updated profile.', 'success');
    } catch (err: any) {
      onToast('Save failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTriggerSync = async (code?: string) => {
    setSyncingCode(code || 'all');
    try {
      const runs = await api.triggerSync(code);
      const ok = runs.filter((r) => r.status === 'success').length;
      onToast('Sync completed', `${ok} connector(s) updated with verified portal records.`, 'success');
      loadAll();
      onSyncComplete();
    } catch (err: any) {
      onToast('Sync failed', err.message, 'error');
    } finally {
      setSyncingCode(null);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const res = await api.importPortalFile(file, importSource);
      setLastImport(res);
      onToast(
        'Portal export imported',
        `+${res.inserted} inserted, ~${res.updated} updated, ${res.deduplicated} deduplicated.`,
        'success'
      );
      loadAll();
      onSyncComplete();
    } catch (err: any) {
      onToast('Import failed', err.message, 'error');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  if (loading || !profile) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-64" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Workspace Settings &amp; Data Connectors
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Configure your organisation profile, import manual portal exports, and inspect automated sync pipelines
        </p>
      </div>

      {/* Top Row: Business Profile + System/Importer */}
      <div className="grid lg:grid-cols-3 gap-5 items-start">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Business Profile (Powers AI Match Scoring)
            </h2>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
            <div>
              <label htmlFor="bp-name" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Company / Firm Name</label>
              <input
                id="bp-name"
                type="text"
                value={profile.company_name}
                onChange={(e) => setProfile({ ...profile, company_name: e.target.value })}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="bp-sec" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Target Sectors (comma-separated)
                </label>
                <input
                  id="bp-sec"
                  type="text"
                  value={profile.sectors}
                  onChange={(e) => setProfile({ ...profile, sectors: e.target.value })}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label htmlFor="bp-st" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Preferred States (comma-separated)
                </label>
                <input
                  id="bp-st"
                  type="text"
                  value={profile.preferred_states}
                  onChange={(e) => setProfile({ ...profile, preferred_states: e.target.value })}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>

            <div>
              <label htmlFor="bp-cap" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Core Capabilities &amp; Domain Keywords
              </label>
              <textarea
                id="bp-cap"
                rows={2}
                value={profile.capabilities}
                onChange={(e) => setProfile({ ...profile, capabilities: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="bp-turn" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Annual Turnover (₹ Lakhs)
                </label>
                <input
                  id="bp-turn"
                  type="number"
                  value={profile.annual_turnover_lakhs}
                  onChange={(e) => setProfile({ ...profile, annual_turnover_lakhs: Number(e.target.value) })}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label htmlFor="bp-emd" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Max EMD Budget (₹ Lakhs)
                </label>
                <input
                  id="bp-emd"
                  type="number"
                  value={profile.max_emd_budget_lakhs}
                  onChange={(e) => setProfile({ ...profile, max_emd_budget_lakhs: Number(e.target.value) })}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label htmlFor="bp-cert" className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Certifications</label>
                <input
                  id="bp-cert"
                  type="text"
                  value={profile.certifications}
                  onChange={(e) => setProfile({ ...profile, certifications: e.target.value })}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button type="submit" variant="primary" size="sm" disabled={saving}>
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving…' : 'Save Business Profile'}
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          {/* Human-in-the-Loop Portal Export Importer */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center gap-2">
              <FileUp className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Portal Export Importer
              </h2>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Ingest CSV, Excel (`.xlsx`), or JSON exports downloaded after manual CAPTCHA verification on CPPP, GeM, or
              state portals. Automatically deduplicates via SHA-256 hash.
            </p>

            <div className="space-y-2">
              <label htmlFor="imp-src" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Attribution Portal
              </label>
              <select
                id="imp-src"
                value={importSource}
                onChange={(e) => setImportSource(e.target.value)}
                className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {sources.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
              <label className="w-full inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 cursor-pointer transition-colors">
                <FileUp className="h-3.5 w-3.5" />
                <span>{importing ? 'Importing…' : 'Upload CSV / XLSX / JSON'}</span>
                <input
                  type="file"
                  accept=".csv,.xlsx,.json"
                  disabled={importing}
                  onChange={handleImportFile}
                  className="hidden"
                />
              </label>
            </div>

            {lastImport && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-[11px] text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
                <strong>{lastImport.filename}</strong>: +{lastImport.inserted} inserted · ~{lastImport.updated} updated ·{' '}
                {lastImport.deduplicated} deduped
              </div>
            )}
          </Card>

          {/* AI & Scheduler Status */}
          <Card className="p-5 space-y-2.5 text-xs">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-600" />
              Engine &amp; Scheduler Telemetry
            </h2>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">AI Engine</span>
              <span className="font-mono text-[11px] font-medium text-slate-900 dark:text-slate-100 truncate max-w-[170px]">
                {aiStatus?.model || 'SQL Tool-Calling'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Background Sync</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Clock className="h-3 w-3" />
                {scheduler?.enabled ? `Every ${scheduler.interval_hours}h` : 'Manual'}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Interface Theme</span>
              <Button variant="secondary" size="sm" onClick={onToggleDarkMode}>
                {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {darkMode ? 'Light' : 'Dark'}
              </Button>
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-600 dark:bg-slate-900 dark:text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>Zero-hallucination enforcement active across all SQL &amp; PDF extractors.</span>
            </div>
          </Card>
        </div>
      </div>

      {/* Data Sources & Compliance Table */}
      <Card className="overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="h-4 w-4 text-blue-600" />
              Portal Integrations &amp; Compliance Registry
            </h2>
            <p className="text-xs text-slate-500">
              Every integrated portal strictly honours robots.txt, CAPTCHA gates, and official API access policies
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={() => handleTriggerSync()} disabled={syncingCode !== null}>
            <RefreshCw className={cn('h-3.5 w-3.5', syncingCode === 'all' && 'animate-spin')} />
            {syncingCode === 'all' ? 'Syncing…' : 'Sync All Connectors'}
          </Button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {sources.map((s) => {
            const badge = sourceModeLabel(s.integration_mode);
            const canAutoSync = s.integration_mode === 'live_api' || s.integration_mode === 'verified_snapshot';
            return (
              <div key={s.code} className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-3.5 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">{s.name}</span>
                    <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-medium', badge.tone)}>
                      {badge.label}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">{s.record_count} records</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{s.coverage_notes}</p>
                  <div className="mt-1 text-[10px] text-slate-400">Policy: {s.robots_policy}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {canAutoSync && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={syncingCode !== null}
                      onClick={() => handleTriggerSync(s.code)}
                    >
                      <RefreshCw className={cn('h-3 w-3', syncingCode === s.code && 'animate-spin')} />
                      Sync
                    </Button>
                  )}
                  <a
                    href={s.portal_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Portal
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Sync Run Audit Log */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Ingestion Sync Audit Log</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-900/50">
              <tr>
                <th className="px-5 py-2.5">Source</th>
                <th className="px-4 py-2.5">Trigger</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Fetched</th>
                <th className="px-4 py-2.5">Inserted / Updated</th>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {syncRuns.slice(0, 10).map((run) => (
                <tr key={run.id}>
                  <td className="px-5 py-2.5 font-mono text-[11px] font-medium">{run.source_code}</td>
                  <td className="px-4 py-2.5 capitalize text-slate-500">{run.trigger_type}</td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {run.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">{run.fetched_count}</td>
                  <td className="px-4 py-2.5 tabular-nums">
                    +{run.inserted_count} / ~{run.updated_count}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-slate-500">{formatDate(run.started_at, true)}</td>
                  <td className="px-4 py-2.5 text-slate-500 max-w-md truncate">{run.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
