import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CalendarClock,
  Download,
  FileSpreadsheet,
  FolderPlus,
  Kanban,
  List,
  Trash2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { formatDate, formatRelativeDeadline } from '../lib/format';
import type { SavedTender, TenderList } from '../types';
import { Button, Card, EmptyState, SectionLabel, Skeleton, StatusBadge, cn } from '../components/ui/Primitives';

interface WorkspacePageProps {
  onSavedChanged: () => void;
  onToast: (title: string, description?: string, tone?: 'info' | 'success' | 'error') => void;
}

const PIPELINE_STAGES = [
  { value: 'saved', label: 'Saved' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'preparing_bid', label: 'Preparing Bid' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'won', label: 'Won' },
];

export function WorkspacePage({ onSavedChanged, onToast }: WorkspacePageProps) {
  const navigate = useNavigate();
  const [saved, setSaved] = useState<SavedTender[]>([]);
  const [lists, setLists] = useState<TenderList[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedList, setSelectedList] = useState<number | 'all'>('all');
  const [layoutMode, setLayoutMode] = useState<'board' | 'table'>('board');
  const [newListName, setNewListName] = useState('');
  const [creatingList, setCreatingList] = useState(false);

  const loadWorkspace = () => {
    setLoading(true);
    Promise.all([api.listSavedTenders(), api.listTenderLists()])
      .then(([s, l]) => {
        setSaved(s);
        setLists(l);
      })
      .catch((err) => onToast('Failed to load pipeline', err.message, 'error'))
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
      onToast('List created', newListName.trim(), 'success');
    } catch (err: any) {
      onToast('Could not create list', err.message, 'error');
    } finally {
      setCreatingList(false);
    }
  };

  const handleDeleteList = async (id: number, name: string) => {
    if (!window.confirm(`Delete personal list "${name}"? Saved tenders inside remain in your pipeline.`)) return;
    try {
      await api.deleteTenderList(id);
      if (selectedList === id) setSelectedList('all');
      loadWorkspace();
      onToast('List removed', name);
    } catch (err: any) {
      onToast('Delete failed', err.message, 'error');
    }
  };

  const handleStatusChange = async (tenderDbId: number, status: string) => {
    try {
      await api.updateSavedTender(tenderDbId, { application_status: status });
      setSaved((prev) => prev.map((s) => (s.tender_db_id === tenderDbId ? { ...s, application_status: status } : s)));
      onToast('Stage updated', status.replace('_', ' '), 'success');
    } catch (err: any) {
      onToast('Update failed', err.message, 'error');
    }
  };

  const handleRemoveSaved = async (tenderDbId: number, tid: string) => {
    try {
      await api.unsaveTender(tenderDbId);
      setSaved((prev) => prev.filter((s) => s.tender_db_id !== tenderDbId));
      onSavedChanged();
      onToast('Removed from pipeline', tid);
    } catch (err: any) {
      onToast('Remove failed', err.message, 'error');
    }
  };

  const filtered = saved.filter((s) => selectedList === 'all' || s.list_id === selectedList);

  const handleExportSaved = (fmt: 'csv' | 'xlsx') => {
    if (filtered.length === 0) return;
    const ids = filtered.map((s) => s.tender_db_id).join(',');
    window.open(api.getExportUrl(fmt, { ids }), '_blank');
    onToast(`Exporting ${filtered.length} pipeline item(s) to ${fmt.toUpperCase()}`, undefined, 'success');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#E3E0D7] dark:border-[#22252D]">
        <div>
          <SectionLabel>Opportunity Management · Multi-Stage Pipeline</SectionLabel>
          <h1 className="mt-1 font-editorial text-[28px] font-medium leading-tight text-[#141517] dark:text-[#F3F2EE]">
            Bid Pipeline
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[#E3E0D7] bg-white p-0.5 dark:border-[#252830] dark:bg-[#111317]">
            <button
              onClick={() => setLayoutMode('board')}
              className={cn(
                'inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer',
                layoutMode === 'board' ? 'bg-[#0F4C3A] text-[#F6F5F1]' : 'text-[#5C5F66]'
              )}
            >
              <Kanban className="h-3.5 w-3.5" />
              Board
            </button>
            <button
              onClick={() => setLayoutMode('table')}
              className={cn(
                'inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer',
                layoutMode === 'table' ? 'bg-[#0F4C3A] text-[#F6F5F1]' : 'text-[#5C5F66]'
              )}
            >
              <List className="h-3.5 w-3.5" />
              Ledger
            </button>
          </div>
          <Button variant="secondary" size="sm" disabled={filtered.length === 0} onClick={() => handleExportSaved('csv')}>
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
          <Button variant="secondary" size="sm" disabled={filtered.length === 0} onClick={() => handleExportSaved('xlsx')}>
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400" /> Excel
          </Button>
        </div>
      </div>

      {/* Personal Lists Bar + Create Inline */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setSelectedList('all')}
            className={cn(
              'rounded-md border px-3 py-1 text-xs font-medium cursor-pointer transition-colors',
              selectedList === 'all'
                ? 'border-[#0F4C3A] bg-[#0F4C3A] text-[#F6F5F1]'
                : 'border-[#E3E0D7] bg-white text-[#5C5F66] hover:text-[#141517] dark:border-[#262932] dark:bg-[#111317] dark:text-[#9A9EA8]'
            )}
          >
            All Opportunities ({saved.length})
          </button>
          {lists.map((l) => (
            <div
              key={l.id}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium',
                selectedList === l.id
                  ? 'border-[#0F4C3A] bg-[#EAF3F0] text-[#0F4C3A] dark:bg-[#142C24] dark:text-emerald-300'
                  : 'border-[#E3E0D7] bg-white text-[#5C5F66] dark:border-[#262932] dark:bg-[#111317] dark:text-[#9A9EA8]'
              )}
            >
              <button onClick={() => setSelectedList(l.id)} className="cursor-pointer">
                {l.name} ({l.item_count})
              </button>
              <button
                onClick={() => handleDeleteList(l.id, l.name)}
                className="text-[#888B93] hover:text-rose-600 cursor-pointer"
                title="Delete list"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleCreateList} className="flex items-center gap-1.5">
          <input
            aria-label="New list name"
            type="text"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="New list name…"
            className="h-7.5 w-44 rounded-md border border-[#E3E0D7] bg-white px-2.5 text-xs dark:border-[#262932] dark:bg-[#111317]"
          />
          <Button type="submit" variant="secondary" size="sm" disabled={creatingList || !newListName.trim()}>
            <FolderPlus className="h-3.5 w-3.5" />
            Add List
          </Button>
        </form>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="grid md:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Briefcase className="h-5 w-5" />}
            title="Your Bid Pipeline is empty"
            description="Save active tenders from Explore Tenders to advance them across Reviewing, Preparing Bid, Submitted, and Won."
            action={
              <Button variant="primary" size="sm" onClick={() => navigate('/explore?status=open')}>
                Explore Active Tenders
              </Button>
            }
          />
        </Card>
      ) : layoutMode === 'board' ? (
        <div className="grid md:grid-cols-3 xl:grid-cols-5 gap-3.5 items-start">
          {PIPELINE_STAGES.map((stage, stageIdx) => {
            const colItems = filtered.filter((s) => s.application_status === stage.value);
            const nextStage = PIPELINE_STAGES[stageIdx + 1];
            return (
              <div
                key={stage.value}
                className="rounded-lg border border-[#E3E0D7] bg-[#FBFBF9] dark:border-[#22252D] dark:bg-[#0E1014] overflow-hidden"
              >
                <div className="flex items-center justify-between px-3 py-2.5 border-b border-[#E3E0D7] dark:border-[#22252D]">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C5F66] dark:text-[#9A9EA8]">
                    {stage.label}
                  </span>
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-[#0F4C3A] dark:text-emerald-400">
                    {colItems.length}
                  </span>
                </div>
                <div className="p-2.5 space-y-2.5 min-h-[160px]">
                  {colItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-md border border-[#E3E0D7] bg-white p-3 space-y-2 hover:border-[#CECAC0] dark:border-[#252830] dark:bg-[#14171D] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] font-medium text-[#0F4C3A] dark:text-emerald-400 truncate">
                          {item.tender.tender_id}
                        </span>
                        <button
                          onClick={() => handleRemoveSaved(item.tender_db_id, item.tender.tender_id)}
                          className="text-[#888B93] hover:text-rose-600 cursor-pointer"
                          title="Remove"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        onClick={() => navigate(`/tenders/${item.tender_db_id}`)}
                        className="text-left text-xs font-medium text-[#141517] hover:text-[#0F4C3A] dark:text-[#F3F2EE] dark:hover:text-emerald-400 line-clamp-2 leading-snug cursor-pointer"
                      >
                        {item.tender.title}
                      </button>
                      <div className="text-[11px] text-[#888B93] truncate">{item.tender.organisation}</div>
                      <div className="flex items-center justify-between text-[10px] font-mono pt-1 border-t border-[#EFEDE7] dark:border-[#1F222A]">
                        <span className="text-[#B45309] dark:text-amber-400">
                          {formatRelativeDeadline(item.tender.closing_date)}
                        </span>
                        {nextStage && (
                          <button
                            onClick={() => handleStatusChange(item.tender_db_id, nextStage.value)}
                            className="inline-flex items-center gap-0.5 text-[#0F4C3A] hover:underline dark:text-emerald-400 cursor-pointer"
                            title={`Advance to ${nextStage.label}`}
                          >
                            {nextStage.label}
                            <ArrowRight className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E3E0D7] bg-[#FBFBF9] text-[10px] font-semibold uppercase tracking-[0.07em] text-[#888B93] dark:border-[#22252D] dark:bg-[#14161B]">
                <tr>
                  <th className="px-4 py-2.5">Tender / ID</th>
                  <th className="px-4 py-2.5">Agency</th>
                  <th className="px-4 py-2.5">Closing</th>
                  <th className="px-4 py-2.5">Reminder / Notes</th>
                  <th className="px-4 py-2.5">Stage</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FBFBF9] dark:hover:bg-[#15181E]">
                    <td
                      onClick={() => navigate(`/tenders/${item.tender_db_id}`)}
                      className="px-4 py-3 max-w-sm cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-[#0F4C3A] dark:text-emerald-400">
                          {item.tender.tender_id}
                        </span>
                        <StatusBadge status={item.tender.status} />
                      </div>
                      <div className="mt-0.5 font-medium text-[#141517] dark:text-[#F3F2EE] line-clamp-1">
                        {item.tender.title}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#5C5F66] dark:text-[#9A9EA8] max-w-[180px] truncate">
                      {item.tender.organisation}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] whitespace-nowrap">
                      {formatDate(item.tender.closing_date)}
                    </td>
                    <td className="px-4 py-3 max-w-[200px]">
                      {item.reminder_date && (
                        <div className="inline-flex items-center gap-1 font-mono text-[10px] text-[#B45309]">
                          <CalendarClock className="h-3 w-3" /> {item.reminder_date}
                        </div>
                      )}
                      {item.notes && <div className="text-[11px] text-[#5C5F66] truncate">{item.notes}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={item.application_status}
                        onChange={(e) => handleStatusChange(item.tender_db_id, e.target.value)}
                        className="h-7.5 rounded border border-[#E3E0D7] bg-white px-2 text-xs dark:border-[#262932] dark:bg-[#16191F]"
                      >
                        {PIPELINE_STAGES.map((st) => (
                          <option key={st.value} value={st.value}>{st.label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveSaved(item.tender_db_id, item.tender.tender_id)}
                        title="Remove"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#888B93] hover:text-rose-600" />
                      </Button>
                    </td>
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
