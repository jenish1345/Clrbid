import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Briefcase,
  Compass,
  FileSearch,
  LayoutDashboard,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import type { Tender } from '../types';
import { StatusBadge } from './ui/Primitives';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSyncNow: () => void;
  onToggleDarkMode: () => void;
}

export function CommandPalette({ open, onClose, onSyncNow, onToggleDarkMode }: CommandPaletteProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Tender[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      return;
    }
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    const timer = setTimeout(() => {
      setSearching(true);
      api
        .listTenders({ q, page_size: 6 })
        .then((res) => setResults(res.items))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const go = (path: string) => {
    navigate(path);
    onClose();
  };

  const quickActions = [
    { label: 'Command Centre', icon: LayoutDashboard, action: () => go('/') },
    { label: 'Explore Active Tenders', icon: Compass, action: () => go('/explore?status=open') },
    { label: 'Open AI Copilot Workspace', icon: Sparkles, action: () => go('/copilot') },
    { label: 'Tamil Nadu Open Opportunities', icon: FileSearch, action: () => go('/explore?state=Tamil+Nadu&status=open') },
    { label: 'Closing Within 7 Days', icon: FileSearch, action: () => go('/explore?date_preset=closing_7d') },
    { label: 'Bid Pipeline (Kanban)', icon: Briefcase, action: () => go('/workspace') },
    { label: 'Alert Inbox & Rules', icon: Bell, action: () => go('/alerts') },
    { label: 'Analytics Studio', icon: BarChart3, action: () => go('/analytics') },
    { label: 'Connectors & Portal Importer', icon: Settings, action: () => go('/settings') },
    { label: 'Sync Live Portal Feeds', icon: RefreshCw, action: () => { onClose(); onSyncNow(); } },
    { label: 'Toggle Light / Dark Surface', icon: Moon, action: () => { onClose(); onToggleDarkMode(); } },
  ].filter((a) => !query.trim() || a.label.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[13vh] px-4">
      <div className="fixed inset-0 bg-black/35" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-lg border border-[#E3E0D7] bg-white shadow-2xl dark:border-[#2A2E37] dark:bg-[#111317]">
        <div className="flex items-center gap-2.5 border-b border-[#E3E0D7] px-4 py-3 dark:border-[#22252D]">
          <Search className="h-4 w-4 text-[#888B93] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search verified tenders by ID, title, agency, or run a command…"
            className="flex-1 bg-transparent text-sm text-[#141517] placeholder:text-[#888B93] focus:outline-none dark:text-[#F3F2EE]"
          />
          <kbd className="rounded border border-[#E3E0D7] bg-[#F6F5F1] px-1.5 py-0.5 text-[10px] font-mono text-[#5C5F66] dark:border-[#2A2E37] dark:bg-[#1A1D24] dark:text-[#9A9EA8]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-1.5 space-y-2">
          {query.trim() && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#888B93]">
                {searching ? 'Querying database…' : `Tenders (${results.length})`}
              </div>
              {results.map((t) => (
                <button
                  key={t.id}
                  onClick={() => go(`/tenders/${t.id}`)}
                  className="w-full flex items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left hover:bg-[#F6F5F1] dark:hover:bg-[#1A1D24] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-[#0F4C3A] dark:text-emerald-400">
                        {t.tender_id}
                      </span>
                      <StatusBadge status={t.status} />
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-[#141517] dark:text-[#F3F2EE] line-clamp-1">
                      {t.title}
                    </div>
                    <div className="text-[11px] text-[#5C5F66] dark:text-[#9A9EA8] truncate">
                      {t.organisation} · {t.state} · Closes {formatDate(t.closing_date)}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-[#888B93] shrink-0" />
                </button>
              ))}
              {!searching && results.length === 0 && (
                <div className="px-2.5 py-2 text-xs text-[#888B93]">No matching tenders for “{query}”.</div>
              )}
            </div>
          )}

          {quickActions.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#888B93]">
                Navigate &amp; Actions
              </div>
              {quickActions.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    onClick={item.action}
                    className="w-full flex items-center justify-between rounded-md px-2.5 py-2 text-xs font-medium text-[#141517] hover:bg-[#F6F5F1] dark:text-[#F3F2EE] dark:hover:bg-[#1A1D24] cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-3.5 w-3.5 text-[#5C5F66] dark:text-[#9A9EA8]" />
                      {item.label}
                    </span>
                    <ArrowRight className="h-3 w-3 text-[#888B93]" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
