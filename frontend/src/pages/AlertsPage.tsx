import React, { useEffect, useState } from 'react';
import { ArrowRight, Bell, BellOff, CheckCheck, Inbox, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import type { AlertNotification, AlertRule, FilterFacets } from '../types';
import { Button, Card, EmptyState, SectionLabel, Skeleton, cn } from '../components/ui/Primitives';

interface AlertsPageProps {
  onViewMatchingTenders: (filters: Record<string, string>) => void;
  onInboxChanged: () => void;
  onToast: (title: string, description?: string, tone?: 'info' | 'success' | 'error') => void;
}

export default function AlertsPage({
  onViewMatchingTenders,
  onInboxChanged,
  onToast,
}: AlertsPageProps) {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<AlertRule[]>([]);
  const [inbox, setInbox] = useState<AlertNotification[]>([]);
  const [facets, setFacets] = useState<FilterFacets | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [keywords, setKeywords] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [sectorVal, setSectorVal] = useState('');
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
        frequency,
      });
      setName('');
      setKeywords('');
      setStateVal('');
      setSectorVal('');
      loadAll();
      onInboxChanged();
      onToast('Watchlist created', 'Matching tenders delivered to your Alert Inbox.', 'success');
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
      onToast(updated.is_active ? 'Watchlist activated' : 'Watchlist paused', updated.name);
    } catch (err: any) {
      onToast('Update failed', err.message, 'error');
    }
  };

  const handleDelete = async (rule: AlertRule) => {
    if (!window.confirm(`Delete watchlist "${rule.name}"?`)) return;
    try {
      await api.deleteAlert(rule.id);
      setAlerts((prev) => prev.filter((a) => a.id !== rule.id));
      onInboxChanged();
      onToast('Watchlist deleted', rule.name);
    } catch (err: any) {
      onToast('Delete failed', err.message, 'error');
    }
  };

  const handleOpenNotif = async (n: AlertNotification) => {
    if (!n.is_read) {
      try {
        await api.markNotificationRead(n.id);
        setInbox((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
        onInboxChanged();
      } catch {
        // ignore
      }
    }
    navigate(`/tenders/${n.tender_db_id}`);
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#E3E0D7] dark:border-[#22252D]">
        <div>
          <SectionLabel>Automated Monitoring · Live Delivery</SectionLabel>
          <h1 className="mt-1 font-editorial text-[28px] font-medium leading-tight text-[#141517] dark:text-[#F3F2EE]">
            Alert Inbox &amp; Watchlists
          </h1>
        </div>
        {unreadCount > 0 && (
          <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
            <CheckCheck className="h-3.5 w-3.5" />
            Mark {unreadCount} read
          </Button>
        )}
      </div>

      {/* Split-Pane Mail Client Layout */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 7 COLS: Live Notification Inbox */}
        <Card className="lg:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E3E0D7] bg-[#FBFBF9] dark:border-[#22252D] dark:bg-[#14161B]">
            <div className="flex items-center gap-2">
              <Inbox className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400" />
              <SectionLabel>Matched Tender Feed ({unreadCount} unread)</SectionLabel>
            </div>
          </div>

          {loading ? (
            <div className="p-4 space-y-2.5">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : inbox.length === 0 ? (
            <EmptyState
              icon={<Inbox className="h-4.5 w-4.5" />}
              title="Inbox is clear"
              description="New tender matches evaluated on sync or import appear here automatically."
            />
          ) : (
            <div className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027] max-h-[70vh] overflow-y-auto">
              {inbox.map((n) => (
                <button
                  key={n.id}
                  onClick={() => handleOpenNotif(n)}
                  className={cn(
                    'w-full px-4 py-3.5 flex items-start justify-between gap-3 text-left hover:bg-[#FBFBF9] dark:hover:bg-[#15181E] cursor-pointer transition-colors',
                    !n.is_read && 'bg-[#EAF3F0]/40 dark:bg-[#142C24]/25'
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.is_read && <span className="h-1.5 w-1.5 rounded-full bg-[#0F4C3A] shrink-0" />}
                      <span className="rounded border border-[#C2DFD5] bg-[#EAF3F0] px-1.5 py-0 text-[10px] font-medium text-[#0F4C3A] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {n.alert_name}
                      </span>
                      <span className="font-mono text-[11px] text-[#888B93]">{n.tender_id}</span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[#141517] dark:text-[#F3F2EE] line-clamp-1">
                      {n.tender_title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#5C5F66] dark:text-[#9A9EA8]">
                      {n.organisation} · {n.state} · Closes {formatDate(n.closing_date)}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-[#888B93] shrink-0 mt-1" />
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* RIGHT 5 COLS: Active Watchlists + Compact Rule Creator */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E3E0D7] bg-[#FBFBF9] dark:border-[#22252D] dark:bg-[#14161B]">
              <SectionLabel>Active Watchlist Rules ({alerts.length})</SectionLabel>
            </div>
            <div className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027]">
              {alerts.map((rule) => (
                <div key={rule.id} className={cn('p-4 space-y-2', !rule.is_active && 'opacity-55')}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#141517] dark:text-[#F3F2EE]">{rule.name}</div>
                      <div className="text-[11px] text-[#888B93] mt-0.5">{rule.keywords}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" onClick={() => handleToggle(rule)} title="Toggle rule">
                        {rule.is_active ? (
                          <Bell className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400" />
                        ) : (
                          <BellOff className="h-3.5 w-3.5 text-[#888B93]" />
                        )}
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(rule)} title="Delete rule">
                        <Trash2 className="h-3.5 w-3.5 text-[#888B93] hover:text-rose-600" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#888B93]">
                      {rule.state || 'All States'} · {rule.sector || 'All Sectors'} · {rule.frequency}
                    </span>
                    <button
                      onClick={() =>
                        onViewMatchingTenders({
                          state: rule.state || '',
                          sector: rule.sector || '',
                          category: rule.category || '',
                          status: 'open',
                        })
                      }
                      className="font-mono font-semibold text-[#0F4C3A] hover:underline dark:text-emerald-400 cursor-pointer"
                    >
                      {rule.matching_count} open →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4.5">
            <SectionLabel className="mb-3">Create New Watchlist</SectionLabel>
            <form onSubmit={handleCreate} className="space-y-2.5 text-xs">
              <input
                aria-label="Watchlist name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Rule name (e.g. Healthcare DPR Advisory)"
                className="w-full h-8.5 rounded-md border border-[#E3E0D7] bg-white px-2.5 dark:border-[#262932] dark:bg-[#16191F]"
              />
              <input
                aria-label="Keywords"
                type="text"
                required
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="Keywords: DPR, PMC, Feasibility, Hospital"
                className="w-full h-8.5 rounded-md border border-[#E3E0D7] bg-white px-2.5 dark:border-[#262932] dark:bg-[#16191F]"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="State"
                  value={stateVal}
                  onChange={(e) => setStateVal(e.target.value)}
                  className="h-8.5 rounded-md border border-[#E3E0D7] bg-white px-2 dark:border-[#262932] dark:bg-[#16191F]"
                >
                  <option value="">Any State</option>
                  {(facets?.states || []).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select
                  aria-label="Sector"
                  value={sectorVal}
                  onChange={(e) => setSectorVal(e.target.value)}
                  className="h-8.5 rounded-md border border-[#E3E0D7] bg-white px-2 dark:border-[#262932] dark:bg-[#16191F]"
                >
                  <option value="">Any Sector</option>
                  {(facets?.sectors || []).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Frequency"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="h-8.5 rounded-md border border-[#E3E0D7] bg-white px-2 dark:border-[#262932] dark:bg-[#16191F]"
                >
                  <option value="realtime">On every sync</option>
                  <option value="daily">Daily digest</option>
                  <option value="weekly">Weekly</option>
                </select>
                <Button type="submit" variant="primary" size="md" className="flex-1" disabled={submitting}>
                  <Plus className="h-3.5 w-3.5" />
                  {submitting ? 'Creating…' : 'Create Watchlist'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
