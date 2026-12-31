import React, { useEffect, useState } from 'react';
import { ArrowRight, Bell, BellOff, CheckCheck, Inbox, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import type { AlertNotification, AlertRule, FilterFacets } from '../types';
import { Button, Card, EmptyState, Skeleton, cn } from '../components/ui/Primitives';

interface AlertsPageProps {
  onViewMatchingTenders: (filters: Record<string, string>) => void;
  onSelectTender: (id: number) => void;
  onInboxChanged: () => void;
  onToast: (title: string, description?: string, tone?: 'info' | 'success' | 'error') => void;
}

export default function AlertsPage({
  onViewMatchingTenders,
  onSelectTender,
  onInboxChanged,
  onToast,
}: AlertsPageProps) {
  const [alerts, setAlerts] = useState<AlertRule[]>([]);
  const [inbox, setInbox] = useState<AlertNotification[]>([]);
  const [facets, setFacets] = useState<FilterFacets | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'inbox' | 'rules'>('inbox');

  const [name, setName] = useState('');
  const [keywords, setKeywords] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [sectorVal, setSectorVal] = useState('');
  const [categoryVal, setCategoryVal] = useState('');
  const [frequency, setFrequency] = useState('daily');
  const [submitting, setSubmitting] = useState(false);

  const loadAll = () => {
    setLoading(true);
    Promise.all([api.listAlerts(), api.listAlertInbox(), api.getFacets()])
      .then(([a, inb, f]) => {
        setAlerts(a);
        setInbox(inb);
        setFacets(f);
      })
      .catch((err) => onToast('Failed to load alerts', err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !keywords.trim()) return;
    setSubmitting(true);
    try {
      await api.createAlert({
        name: name.trim(),
        keywords: keywords.trim(),
        state: stateVal || null,
        sector: sectorVal || null,
        category: categoryVal || null,
        frequency,
      });
      setName('');
      setKeywords('');
      setStateVal('');
      setSectorVal('');
      setCategoryVal('');
      loadAll();
      onInboxChanged();
      onToast('Alert rule created', 'Matched tenders delivered to your Alert Inbox.', 'success');
    } catch (err: any) {
      onToast('Could not create alert', err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (rule: AlertRule) => {
    try {
      const updated = await api.updateAlert(rule.id, { is_active: !rule.is_active });
      setAlerts((prev) => prev.map((a) => (a.id === rule.id ? updated : a)));
      onToast(updated.is_active ? 'Alert activated' : 'Alert paused', updated.name);
    } catch (err: any) {
      onToast('Update failed', err.message, 'error');
    }
  };

  const handleDelete = async (rule: AlertRule) => {
    if (!window.confirm(`Delete alert rule "${rule.name}"?`)) return;
    try {
      await api.deleteAlert(rule.id);
      setAlerts((prev) => prev.filter((a) => a.id !== rule.id));
      onInboxChanged();
      onToast('Alert deleted', rule.name);
    } catch (err: any) {
      onToast('Delete failed', err.message, 'error');
    }
  };

  const handleOpenNotification = async (n: AlertNotification) => {
    if (!n.is_read) {
      try {
        await api.markNotificationRead(n.id);
        setInbox((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
        onInboxChanged();
      } catch {
        // ignore
      }
    }
    onSelectTender(n.tender_db_id);
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setInbox((prev) => prev.map((x) => ({ ...x, is_read: true })));
      onInboxChanged();
      onToast('All notifications marked read');
    } catch (err: any) {
      onToast('Action failed', err.message, 'error');
    }
  };

  const unreadCount = inbox.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Alert Inbox &amp; Watchlist Rules
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time alert delivery evaluated automatically on every portal sync and import
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              onClick={() => setView('inbox')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer',
                view === 'inbox' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-500'
              )}
            >
              <Inbox className="h-3.5 w-3.5" />
              Inbox ({unreadCount} unread)
            </button>
            <button
              onClick={() => setView('rules')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer',
                view === 'rules' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-500'
              )}
            >
              <Bell className="h-3.5 w-3.5" />
              Rules ({alerts.length})
            </button>
          </div>
          {view === 'inbox' && unreadCount > 0 && (
            <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </Button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5 items-start">
        {/* Create Alert Form */}
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">New Tender Alert Rule</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label htmlFor="al-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Alert Name</label>
              <input
                id="al-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Healthcare DPR & Advisory"
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div>
              <label htmlFor="al-kw" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Keywords (comma-separated)
              </label>
              <input
                id="al-kw"
                type="text"
                required
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="DPR, PMC, Feasibility, Hospital, Advisory"
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="al-state" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">State</label>
                <select
                  id="al-state"
                  value={stateVal}
                  onChange={(e) => setStateVal(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">Any State</option>
                  {(facets?.states || []).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="al-freq" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Frequency</label>
                <select
                  id="al-freq"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="realtime">Real-time on Sync</option>
                  <option value="daily">Daily Digest</option>
                  <option value="weekly">Weekly Summary</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="al-sector" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Sector</label>
                <select
                  id="al-sector"
                  value={sectorVal}
                  onChange={(e) => setSectorVal(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">Any Sector</option>
                  {(facets?.sectors || []).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="al-cat" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Category</label>
                <select
                  id="al-cat"
                  value={categoryVal}
                  onChange={(e) => setCategoryVal(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">Any Category</option>
                  {(facets?.categories || []).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <Button type="submit" variant="primary" size="md" className="w-full" disabled={submitting}>
              <Plus className="h-4 w-4" />
              {submitting ? 'Creating…' : 'Create Alert Rule'}
            </Button>
          </form>
        </Card>

        {/* Right: Inbox OR Rules */}
        <div className="lg:col-span-2 space-y-3">
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          ) : view === 'inbox' ? (
            inbox.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<Inbox className="h-5 w-5" />}
                  title="Alert Inbox is clear"
                  description="Matched tenders from your active watchlists will appear here automatically after each sync."
                />
              </Card>
            ) : (
              <Card className="divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                {inbox.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => handleOpenNotification(n)}
                    className={cn(
                      'w-full flex items-start justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors',
                      !n.is_read && 'bg-blue-50/40 dark:bg-blue-950/20'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!n.is_read && <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" />}
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                          {n.alert_name}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">{n.tender_id}</span>
                      </div>
                      <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white line-clamp-1">
                        {n.tender_title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {n.organisation} · {n.state} · Closes {formatDate(n.closing_date)}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400 shrink-0 mt-1" />
                  </button>
                ))}
              </Card>
            )
          ) : alerts.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Bell className="h-5 w-5" />}
                title="No alert rules configured"
                description="Create a keyword or state watchlist on the left to continuously monitor active government tenders."
              />
            </Card>
          ) : (
            alerts.map((rule) => (
              <Card key={rule.id} className={cn('p-4 transition-opacity', !rule.is_active && 'opacity-65')}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{rule.name}</h3>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-medium',
                          rule.is_active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        )}
                      >
                        {rule.is_active ? 'Active' : 'Paused'}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400 capitalize">
                        {rule.frequency}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {rule.keywords.split(',').map((k) => (
                        <span
                          key={k}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        >
                          {k.trim()}
                        </span>
                      ))}
                      {rule.state && (
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                          State: {rule.state}
                        </span>
                      )}
                      {rule.sector && (
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          Sector: {rule.sector}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const firstKw = rule.keywords.split(',')[0]?.trim() || '';
                        onViewMatchingTenders({
                          q: rule.state || rule.sector ? '' : firstKw,
                          state: rule.state || '',
                          sector: rule.sector || '',
                          category: rule.category || '',
                          status: 'open',
                        });
                      }}
                    >
                      <span className="tabular-nums font-semibold text-blue-600">{rule.matching_count}</span>
                      matches
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleToggle(rule)} title="Toggle alert">
                      {rule.is_active ? <Bell className="h-4 w-4 text-blue-600" /> : <BellOff className="h-4 w-4 text-slate-400" />}
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(rule)} title="Delete alert">
                      <Trash2 className="h-4 w-4 text-slate-400 hover:text-rose-600" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
