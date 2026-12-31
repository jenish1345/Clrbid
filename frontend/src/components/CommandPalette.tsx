import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Bookmark,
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
  onSelectTender: (id: number) => void;
  onOpenAi: () => void;
  onSyncNow: () => void;
  onToggleDarkMode: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onSelectTender,
  onOpenAi,
  onSyncNow,
  onToggleDarkMode,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Tender[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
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
    }, 200);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const go = (path: string) => {
    navigate(path);
    onClose();
  };

  const quickActions = [
    { label: 'Go to Dashboard', icon: LayoutDashboard, action: () => go('/') },
    { label: 'Explore Active Tenders', icon: Compass, action: () => go('/explore?status=open') },
    { label: 'Tamil Nadu Open Tenders', icon: FileSearch, action: () => go('/explore?state=Tamil+Nadu&status=open') },
    { label: 'Closing Within 7 Days', icon: FileSearch, action: () => go('/explore?date_preset=closing_7d') },
    { label: 'Open AI Assistant', icon: Sparkles, action: () => { onClose(); onOpenAi(); } },
    { label: 'Procurement Analytics', icon: BarChart3, action: () => go('/analytics') },
    { label: 'Saved Tenders & Pipeline', icon: Bookmark, action: () => go('/workspace') },
    { label: 'Alerts & Notification Inbox', icon: Bell, action: () => go('/alerts') },
    { label: 'Settings & Portal Importer', icon: Settings, action: () => go('/settings') },
    { label: 'Sync Live Tender Feeds Now', icon: RefreshCw, action: () => { onClose(); onSyncNow(); } },
    { label: 'Toggle Dark / Light Theme', icon: Moon, action: () => { onClose(); onToggleDarkMode(); } },
  ].filter((a) => !query.trim() || a.label.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4">
      <div className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0D1320]">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tenders by ID, title, agency, or type a command…"
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:border-slate-700 dark:bg-slate-900">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-2">
          {query.trim() && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {searching ? 'Searching verified tenders…' : `Matching Tenders (${results.length})`}
              </div>
              {results.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    onSelectTender(t.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">{t.tender_id}</span>
                      <StatusBadge status={t.status} />
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-slate-900 dark:text-white line-clamp-1">
                      {t.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {t.organisation} · {t.state} · Closes {formatDate(t.closing_date)}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                </button>
              ))}
              {!searching && results.length === 0 && (
                <div className="px-2.5 py-2 text-xs text-slate-500">No tenders matched “{query}”.</div>
              )}
            </div>
          )}

          {quickActions.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Navigation &amp; Commands
              </div>
              {quickActions.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    onClick={item.action}
                    className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-3.5 w-3.5 text-slate-400" />
                      {item.label}
                    </span>
                    <ArrowRight className="h-3 w-3 text-slate-400" />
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
