import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CalendarClock,
  Download,
  FileSpreadsheet,
  FolderPlus,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, formatRelativeDeadline } from '../lib/format';
import type { SavedTender, TenderList } from '../types';
import { Button, Card, EmptyState, Skeleton, StatusBadge, cn } from '../components/ui/Primitives';

interface WorkspacePageProps {
  onSelectTender: (id: number) => void;
  onExplore: () => void;
  onSavedChanged: () => void;
  onToast: (title: string, description?: string, tone?: 'info' | 'success' | 'error') => void;
}

const APP_STATUSES = [
  { value: 'saved', label: 'Saved' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'preparing_bid', label: 'Preparing Bid' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'won', label: 'Won' },
  { value: 'dropped', label: 'Dropped' },
];

export function WorkspacePage({ onSelectTender, onExplore, onSavedChanged, onToast }: WorkspacePageProps) {
  const [saved, setSaved] = useState<SavedTender[]>([]);
  const [lists, setLists] = useState<TenderList[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedList, setSelectedList] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [newListName, setNewListName] = useState('');
  const [creatingList, setCreatingList] = useState(false);

  const loadWorkspace = () => {
    setLoading(true);
    Promise.all([api.listSavedTenders(), api.listTenderLists()])
      .then(([s, l]) => {
        setSaved(s);
        setLists(l);
      })
      .catch((err) => onToast('Failed to load workspace', err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadWorkspace();
  }, []);

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    setCreatingList(true);
    try {
      await api.createTenderList({ name: newListName.trim() });
      setNewListName('');
      loadWorkspace();
      onToast('Tender list created', newListName.trim(), 'success');
    } catch (err: any) {
      onToast('Could not create list', err.message, 'error');
    } finally {
      setCreatingList(false);
    }
  };

  const handleDeleteList = async (id: number, name: string) => {
    if (!window.confirm(`Delete personal list "${name}"? Saved tenders inside will remain saved.`)) return;
    try {
      await api.deleteTenderList(id);
      if (selectedList === id) setSelectedList('all');
      loadWorkspace();
      onToast('List deleted', name);
    } catch (err: any) {
      onToast('Delete failed', err.message, 'error');
    }
  };

  const handleStatusChange = async (tenderDbId: number, status: string) => {
    try {
      await api.updateSavedTender(tenderDbId, { application_status: status });
      setSaved((prev) => prev.map((s) => (s.tender_db_id === tenderDbId ? { ...s, application_status: status } : s)));
      onToast('Application status updated', status.replace('_', ' '), 'success');
    } catch (err: any) {
      onToast('Update failed', err.message, 'error');
    }
  };

  const handleRemoveSaved = async (tenderDbId: number, tid: string) => {
    try {
      await api.unsaveTender(tenderDbId);
      setSaved((prev) => prev.filter((s) => s.tender_db_id !== tenderDbId));
      onSavedChanged();
      onToast('Removed from Saved Tenders', tid);
    } catch (err: any) {
      onToast('Could not remove', err.message, 'error');
    }
  };

  const filtered = saved.filter((s) => {
    if (selectedList !== 'all' && s.list_id !== selectedList) return false;
    if (statusFilter && s.application_status !== statusFilter) return false;
    return true;
  });

  const handleExportSaved = (fmt: 'csv' | 'xlsx') => {
    if (filtered.length === 0) return;
    const ids = filtered.map((s) => s.tender_db_id).join(',');
    window.open(api.getExportUrl(fmt, { ids }), '_blank');
    onToast(`Exporting ${filtered.length} saved tender(s) to ${fmt.toUpperCase()}`, undefined, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Saved Tenders &amp; Bid Workspace
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Organise shortlisted opportunities into lists, track bid preparation stages, notes, and deadline reminders
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" disabled={filtered.length === 0} onClick={() => handleExportSaved('csv')}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button variant="secondary" size="sm" disabled={filtered.length === 0} onClick={() => handleExportSaved('xlsx')}>
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Export Excel
          </Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-4 gap-4 items-start">
        {/* Left: Personal Lists */}
        <Card className="p-4 space-y-4">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Personal Lists</h2>
            <div className="space-y-1">
              <button
                onClick={() => setSelectedList('all')}
                className={cn(
                  'w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium cursor-pointer',
                  selectedList === 'all'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                )}
              >
                <span>All Saved Tenders</span>
                <span className="tabular-nums">{saved.length}</span>
              </button>
              {lists.map((l) => (
                <div
                  key={l.id}
                  className={cn(
                    'flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium group',
                    selectedList === l.id
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  )}
                >
                  <button
                    onClick={() => setSelectedList(l.id)}
                    className="flex-1 flex items-center gap-2 text-left truncate cursor-pointer"
                  >
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: l.color }} />
                    <span className="truncate">{l.name}</span>
                  </button>
                  <div className="flex items-center gap-1.5 ml-2">
                    <span className="tabular-nums text-[11px] opacity-70">{l.item_count}</span>
                    <button
                      onClick={() => handleDeleteList(l.id, l.name)}
                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Delete list"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleCreateList} className="border-t border-slate-100 pt-3 dark:border-slate-800 space-y-2">
            <label className="block text-[11px] font-medium text-slate-500">Create New List</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="e.g. Smart Cities 2027"
                className="flex-1 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <Button type="submit" variant="secondary" size="sm" disabled={creatingList || !newListName.trim()}>
                <FolderPlus className="h-3.5 w-3.5" />
              </Button>
            </div>
          </form>
        </Card>

        {/* Right: Saved Items */}
        <div className="lg:col-span-3 space-y-3">
          {/* Pipeline Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setStatusFilter('')}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium cursor-pointer',
                statusFilter === ''
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              )}
            >
              All Stages ({saved.length})
            </button>
            {APP_STATUSES.map((st) => {
              const cnt = saved.filter((s) => s.application_status === st.value).length;
              return (
                <button
                  key={st.value}
                  onClick={() => setStatusFilter(st.value)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-medium cursor-pointer',
                    statusFilter === st.value
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  )}
                >
                  {st.label} ({cnt})
                </button>
              );
            })}
          </div>

          {loading ? (
            <Card className="p-4 space-y-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </Card>
          ) : filtered.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Bookmark className="h-5 w-5" />}
                title="No saved tenders in this view"
                description="Bookmark active tenders from Explore Tenders to track bid preparation status, notes, and deadline reminders."
                action={
                  <Button variant="primary" size="sm" onClick={onExplore}>
                    Browse Active Tenders
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => (
                <Card
                  key={item.id}
                  className="p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 cursor-pointer" onClick={() => onSelectTender(item.tender_db_id)}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">
                          {item.tender.tender_id}
                        </span>
                        <StatusBadge status={item.tender.status} />
                        {item.list_name && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {item.list_name}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                        {item.tender.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.tender.organisation} · {item.tender.state} · Closes{' '}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {formatDate(item.tender.closing_date)}
                        </strong>{' '}
                        ({formatRelativeDeadline(item.tender.closing_date)})
                      </p>

                      {(item.notes || item.reminder_date) && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
                          {item.reminder_date && (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                              <CalendarClock className="h-3 w-3" />
                              Reminder: {item.reminder_date}
                            </span>
                          )}
                          {item.notes && (
                            <span className="inline-flex items-center gap-1 truncate max-w-md">
                              <StickyNote className="h-3 w-3 text-slate-400 shrink-0" />
                              <span className="truncate">{item.notes}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={item.application_status}
                        onChange={(e) => handleStatusChange(item.tender_db_id, e.target.value)}
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        {APP_STATUSES.map((st) => (
                          <option key={st.value} value={st.value}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveSaved(item.tender_db_id, item.tender.tender_id)}
                        title="Remove from saved"
                      >
                        <Trash2 className="h-4 w-4 text-slate-400 hover:text-rose-600" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
