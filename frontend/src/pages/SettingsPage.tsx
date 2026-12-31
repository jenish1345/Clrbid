import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileUp,
  RefreshCw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, sourceModeLabel } from '../lib/format';
import type { BusinessProfile, DataSource, ImportResult, SyncRun } from '../types';
import { Button, Card, SectionLabel, Skeleton, cn } from '../components/ui/Primitives';

interface SettingsPageProps {
  onSyncComplete: () => void;
  onToast: (title: string, description?: string, tone?: 'info' | 'success' | 'error') => void;
}

export default function SettingsPage({ onSyncComplete, onToast }: SettingsPageProps) {
  const [tab, setTab] = useState<'connectors' | 'profile' | 'audit'>('connectors');
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [sources, setSources] = useState<DataSource[]>([]);
  const [syncRuns, setSyncRuns] = useState<SyncRun[]>([]);
  const [aiStatus, setAiStatus] = useState<{ gemini_configured: boolean; model: string } | null>(null);
  const [scheduler, setScheduler] = useState<{ enabled: boolean; interval_hours: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingCode, setSyncingCode] = useState<string | null>(null);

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
      onToast('Company profile saved', 'Fitment scoring across all tenders updated.', 'success');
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
      onToast('Sync complete', `${ok} connector(s) verified and updated.`, 'success');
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
      onToast('Portal export imported', `+${res.inserted} inserted, ~${res.updated} updated, ${res.deduplicated} deduped.`, 'success');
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
    return <Skeleton className="h-96" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E3E0D7] dark:border-[#22252D]">
        <div>
          <SectionLabel>Operations Console</SectionLabel>
          <h1 className="mt-1 font-editorial text-[28px] font-medium leading-tight text-[#141517] dark:text-[#F3F2EE]">
            Connectors, Importer &amp; Profile
          </h1>
        </div>
        <div className="inline-flex border-b border-transparent gap-1 rounded-md border border-[#E3E0D7] bg-white p-0.5 dark:border-[#252830] dark:bg-[#111317]">
          {(
            [
              { id: 'connectors', label: 'Connectors & Importer' },
              { id: 'profile', label: 'Business Profile' },
              { id: 'audit', label: `Sync Audit (${syncRuns.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'rounded px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap',
                tab === t.id ? 'bg-[#0F4C3A] text-[#F6F5F1]' : 'text-[#5C5F66] hover:text-[#141517] dark:text-[#9A9EA8]'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'connectors' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Cols: Portal Compliance Registry */}
          <Card className="lg:col-span-8 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E3E0D7] bg-[#FBFBF9] dark:border-[#22252D] dark:bg-[#14161B]">
              <div>
                <SectionLabel>Data Provenance</SectionLabel>
                <div className="text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">
                  Indian Government Portal Registry
                </div>
              </div>
              <Button variant="primary" size="sm" onClick={() => handleTriggerSync()} disabled={syncingCode !== null}>
                <RefreshCw className={cn('h-3.5 w-3.5', syncingCode === 'all' && 'animate-spin')} />
                {syncingCode === 'all' ? 'Syncing…' : 'Sync All Live'}
              </Button>
            </div>

            <div className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027]">
              {sources.map((s) => {
                const badge = sourceModeLabel(s.integration_mode);
                const canAutoSync = s.integration_mode === 'live_api' || s.integration_mode === 'verified_snapshot';
                return (
                  <div key={s.code} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#141517] dark:text-[#F3F2EE]">{s.name}</span>
                        <span className={cn('rounded border px-1.5 py-0 text-[10px] font-medium', badge.tone)}>
                          {badge.label}
                        </span>
                        <span className="font-mono text-[11px] text-[#888B93] tabular-nums">{s.record_count} recs</span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#5C5F66] dark:text-[#9A9EA8]">{s.coverage_notes}</p>
                      <div className="mt-0.5 font-mono text-[10px] text-[#888B93]">{s.robots_policy}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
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
                        className="inline-flex h-7.5 items-center gap-1 rounded-md border border-[#E3E0D7] px-2.5 text-xs font-medium text-[#5C5F66] hover:text-[#141517] dark:border-[#262932] dark:text-[#9A9EA8]"
                      >
                        Portal <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Right 4 Cols: Human-in-the-Loop Portal Importer + Telemetry */}
          <div className="lg:col-span-4 space-y-5">
            <Card className="p-5 space-y-3">
              <SectionLabel>Human-in-the-Loop Ingestion</SectionLabel>
              <h2 className="text-sm font-semibold text-[#141517] dark:text-[#F3F2EE]">Portal Export Importer</h2>
              <p className="text-xs text-[#5C5F66] dark:text-[#9A9EA8] leading-relaxed">
                Upload CSV, Excel (`.xlsx`), or JSON exports saved after manual CAPTCHA verification on CPPP, GeM, or
                state portals. Deduplicates via SHA-256 hash automatically.
              </p>
              <div>
                <label htmlFor="imp-src" className="block text-[11px] font-medium text-[#5C5F66] mb-1">
                  Source Attribution
                </label>
                <select
                  id="imp-src"
                  value={importSource}
                  onChange={(e) => setImportSource(e.target.value)}
                  className="w-full h-8.5 rounded-md border border-[#E3E0D7] bg-white px-2.5 text-xs dark:border-[#262932] dark:bg-[#16191F]"
                >
                  {sources.map((s) => (
                    <option key={s.code} value={s.code}>{s.name}</option>
                  ))}
                </select>
              </div>
              <label className="w-full inline-flex h-9 items-center justify-center gap-2 rounded-md bg-[#0F4C3A] px-3 text-xs font-medium text-[#F6F5F1] hover:bg-[#0B3A2C] cursor-pointer transition-colors">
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
              {lastImport && (
                <div className="rounded border border-[#C2DFD5] bg-[#EAF3F0] p-2.5 text-[11px] text-[#0F4C3A]">
                  <strong>{lastImport.filename}</strong>: +{lastImport.inserted} new · ~{lastImport.updated} updated ·{' '}
                  {lastImport.deduplicated} deduped
                </div>
              )}
            </Card>

            <Card className="p-5 space-y-2.5 text-xs">
              <SectionLabel>Runtime Telemetry</SectionLabel>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[#5C5F66]">AI Engine</span>
                <span className="font-mono text-[11px] text-[#141517] dark:text-[#F3F2EE] truncate max-w-[180px]">
                  {aiStatus?.model || 'SQL Tool-Calling'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#5C5F66]">APScheduler</span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#0F4C3A] dark:text-emerald-400">
                  <Clock className="h-3 w-3" />
                  {scheduler?.enabled ? `Every ${scheduler.interval_hours}h` : 'Manual'}
                </span>
              </div>
              <div className="pt-2 border-t border-[#EFEDE7] dark:border-[#1D2027] flex items-start gap-2 text-[11px] text-[#5C5F66] dark:text-[#9A9EA8]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>Zero-hallucination guardrails enforced on all AI &amp; PDF extractors.</span>
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <Card className="max-w-3xl p-6">
          <SectionLabel>Fitment Engine Configuration</SectionLabel>
          <h2 className="mt-0.5 text-sm font-semibold text-[#141517] dark:text-[#F3F2EE] mb-4">
            Organisation Capabilities &amp; Eligibility Profile
          </h2>
          <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
            <div>
              <label htmlFor="bp-name" className="block font-medium text-[#5C5F66] mb-1">Company / Firm Name</label>
              <input
                id="bp-name"
                type="text"
                value={profile.company_name}
                onChange={(e) => setProfile({ ...profile, company_name: e.target.value })}
                className="w-full h-9 rounded-md border border-[#E3E0D7] bg-white px-3 dark:border-[#262932] dark:bg-[#16191F]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="bp-sec" className="block font-medium text-[#5C5F66] mb-1">Target Sectors</label>
                <input
                  id="bp-sec"
                  type="text"
                  value={profile.sectors}
                  onChange={(e) => setProfile({ ...profile, sectors: e.target.value })}
                  className="w-full h-9 rounded-md border border-[#E3E0D7] bg-white px-3 dark:border-[#262932] dark:bg-[#16191F]"
                />
              </div>
              <div>
                <label htmlFor="bp-st" className="block font-medium text-[#5C5F66] mb-1">Preferred States</label>
                <input
                  id="bp-st"
                  type="text"
                  value={profile.preferred_states}
                  onChange={(e) => setProfile({ ...profile, preferred_states: e.target.value })}
                  className="w-full h-9 rounded-md border border-[#E3E0D7] bg-white px-3 dark:border-[#262932] dark:bg-[#16191F]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="bp-cap" className="block font-medium text-[#5C5F66] mb-1">Core Capabilities</label>
              <textarea
                id="bp-cap"
                rows={3}
                value={profile.capabilities}
                onChange={(e) => setProfile({ ...profile, capabilities: e.target.value })}
                className="w-full rounded-md border border-[#E3E0D7] bg-white p-2.5 dark:border-[#262932] dark:bg-[#16191F]"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="bp-turn" className="block font-medium text-[#5C5F66] mb-1">Annual Turnover (₹ L)</label>
                <input
                  id="bp-turn"
                  type="number"
                  value={profile.annual_turnover_lakhs}
                  onChange={(e) => setProfile({ ...profile, annual_turnover_lakhs: Number(e.target.value) })}
                  className="w-full h-9 rounded-md border border-[#E3E0D7] bg-white px-3 font-mono dark:border-[#262932] dark:bg-[#16191F]"
                />
              </div>
              <div>
                <label htmlFor="bp-emd" className="block font-medium text-[#5C5F66] mb-1">Max EMD Budget (₹ L)</label>
                <input
                  id="bp-emd"
                  type="number"
                  value={profile.max_emd_budget_lakhs}
                  onChange={(e) => setProfile({ ...profile, max_emd_budget_lakhs: Number(e.target.value) })}
                  className="w-full h-9 rounded-md border border-[#E3E0D7] bg-white px-3 font-mono dark:border-[#262932] dark:bg-[#16191F]"
                />
              </div>
              <div>
                <label htmlFor="bp-cert" className="block font-medium text-[#5C5F66] mb-1">Certifications</label>
                <input
                  id="bp-cert"
                  type="text"
                  value={profile.certifications}
                  onChange={(e) => setProfile({ ...profile, certifications: e.target.value })}
                  className="w-full h-9 rounded-md border border-[#E3E0D7] bg-white px-3 dark:border-[#262932] dark:bg-[#16191F]"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" variant="primary" size="md" disabled={saving}>
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving…' : 'Save Organisation Profile'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {tab === 'audit' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E3E0D7] bg-[#FBFBF9] text-[10px] font-semibold uppercase tracking-[0.07em] text-[#888B93] dark:border-[#22252D] dark:bg-[#14161B]">
                <tr>
                  <th className="px-5 py-2.5">Connector</th>
                  <th className="px-4 py-2.5">Trigger</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Fetched</th>
                  <th className="px-4 py-2.5">Ins / Upd</th>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027]">
                {syncRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="px-5 py-2.5 font-mono text-[11px] font-medium">{run.source_code}</td>
                    <td className="px-4 py-2.5 capitalize text-[#5C5F66]">{run.trigger_type}</td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#0F4C3A] dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" /> {run.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{run.fetched_count}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">+{run.inserted_count} / ~{run.updated_count}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#888B93]">{formatDate(run.started_at, true)}</td>
                    <td className="px-4 py-2.5 text-[#5C5F66] max-w-sm truncate">{run.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
