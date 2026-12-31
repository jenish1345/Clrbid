import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  Command,
  Compass,
  LayoutDashboard,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import type { User } from '../types';
import { Button, cn } from './ui/Primitives';

interface LayoutProps {
  onOpenCommandPalette: () => void;
  onOpenAuth: () => void;
  onSyncNow: () => void;
  syncing: boolean;
  lastSyncedLabel: string;
  savedCount: number;
  unreadInboxCount: number;
  currentUser: User | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  children: React.ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  key?: string;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Discovery',
    items: [
      { to: '/', label: 'Command Centre', icon: LayoutDashboard, end: true },
      { to: '/explore', label: 'Explore Tenders', icon: Compass },
      { to: '/copilot', label: 'AI Copilot', icon: Sparkles },
    ],
  },
  {
    title: 'Pipeline',
    items: [
      { to: '/workspace', label: 'Bid Pipeline', icon: Briefcase, key: 'saved' },
      { to: '/alerts', label: 'Alert Inbox', icon: Bell, key: 'alerts' },
    ],
  },
  {
    title: 'Intelligence',
    items: [
      { to: '/analytics', label: 'Analytics Studio', icon: BarChart3 },
      { to: '/settings', label: 'Connectors & Profile', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Command Centre',
  '/explore': 'Explore Tenders',
  '/copilot': 'AI Copilot Workspace',
  '/workspace': 'Bid Pipeline',
  '/alerts': 'Alert Inbox & Watchlists',
  '/analytics': 'Analytics Studio',
  '/settings': 'Connectors & Profile',
};

export function Layout({
  onOpenCommandPalette,
  onOpenAuth,
  onSyncNow,
  syncing,
  lastSyncedLabel,
  savedCount,
  unreadInboxCount,
  currentUser,
  darkMode,
  onToggleDarkMode,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const pageTitle = location.pathname.startsWith('/tenders/')
    ? 'Tender Intelligence Dossier'
    : ROUTE_TITLES[location.pathname] || 'Clrbid';

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#FBFBF9] dark:bg-[#0E1014] border-r border-[#E3E0D7] dark:border-[#22252D]">
      {/* Top: Brand + Navigation */}
      <div>
        <div className="flex h-12 items-center justify-between px-4 border-b border-[#E3E0D7] dark:border-[#22252D]">
          <NavLink to="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5">
            <div className="flex h-6.5 w-6.5 items-center justify-center rounded bg-[#0F4C3A] text-[#F6F5F1]">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.3">
                <path d="M5 7h14M5 12h9M5 17h6" strokeLinecap="round" />
                <circle cx="17.5" cy="16.5" r="2.4" fill="#D97706" stroke="none" />
              </svg>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-editorial text-[19px] font-semibold tracking-tight text-[#141517] dark:text-[#F3F2EE]">
                Clrbid
              </span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-[#888B93]">
                IND
              </span>
            </div>
          </NavLink>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-[#5C5F66] hover:text-[#141517]"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Search Trigger inside Rail */}
        <div className="px-3 pt-3 pb-2">
          <button
            onClick={() => {
              setMobileOpen(false);
              onOpenCommandPalette();
            }}
            className="w-full flex items-center justify-between h-8 rounded-md border border-[#E3E0D7] bg-white px-2.5 text-xs text-[#888B93] hover:border-[#CECAC0] hover:text-[#141517] dark:border-[#252830] dark:bg-[#14171D] dark:hover:border-[#343844] dark:hover:text-[#F3F2EE] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Command className="h-3 w-3" />
              <span>Jump to…</span>
            </span>
            <kbd className="font-mono text-[10px] text-[#888B93]">⌘K</kbd>
          </button>
        </div>

        {/* Grouped Nav */}
        <nav className="px-2.5 py-2 space-y-5" aria-label="Primary navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#888B93]">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors',
                          isActive
                            ? 'bg-[#EAF3F0] text-[#0F4C3A] font-semibold dark:bg-[#142C24] dark:text-[#6EE7B7]'
                            : 'text-[#5C5F66] hover:bg-[#EFEDE7] hover:text-[#141517] dark:text-[#9A9EA8] dark:hover:bg-[#171A20] dark:hover:text-[#F3F2EE]'
                        )
                      }
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.key === 'saved' && savedCount > 0 && (
                        <span className="font-mono text-[10px] font-semibold tabular-nums text-[#0F4C3A] dark:text-emerald-300">
                          {savedCount}
                        </span>
                      )}
                      {item.key === 'alerts' && unreadInboxCount > 0 && (
                        <span className="rounded bg-[#B45309] px-1.5 py-0 text-[10px] font-mono font-semibold tabular-nums text-white">
                          {unreadInboxCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom: Account & Reference Telemetry */}
      <div className="border-t border-[#E3E0D7] dark:border-[#22252D] p-3 space-y-2.5">
        <div className="flex items-center justify-between px-1 text-[11px] text-[#888B93]">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0F4C3A] dark:bg-emerald-400" />
            <span>Ref: 31 Dec 2026</span>
          </span>
          <button
            onClick={onToggleDarkMode}
            className="p-1 rounded hover:bg-[#EFEDE7] dark:hover:bg-[#1D2028] text-[#5C5F66] dark:text-[#9A9EA8] cursor-pointer"
            title={darkMode ? 'Switch to light paper' : 'Switch to obsidian dark'}
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>

        <button
          onClick={() => {
            setMobileOpen(false);
            onOpenAuth();
          }}
          className="w-full flex items-center gap-2.5 rounded-md border border-[#E3E0D7] bg-white px-2.5 py-2 text-left hover:border-[#CECAC0] dark:border-[#252830] dark:bg-[#14171D] transition-colors cursor-pointer"
        >
          <UserCircle2 className="h-4.5 w-4.5 text-[#0F4C3A] dark:text-emerald-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#141517] dark:text-[#F3F2EE] truncate">
              {currentUser?.full_name || 'Demo Analyst'}
            </div>
            <div className="text-[10px] text-[#888B93] truncate">{currentUser?.email || 'demo@tenderscope.ai'}</div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F5F1] text-[#141517] dark:bg-[#0B0C0E] dark:text-[#F3F2EE]">
      {/* Fixed Left Rail (Desktop) */}
      <aside className="hidden lg:block w-[236px] shrink-0 fixed inset-y-0 left-0 z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/35" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-[256px] max-w-[85vw] h-full">{SidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[236px]">
        {/* Minimal 48px Top Utility Header */}
        <header className="sticky top-0 z-20 h-12 flex items-center justify-between gap-4 border-b border-[#E3E0D7] bg-[#F6F5F1]/92 backdrop-blur-md px-4 sm:px-6 dark:border-[#22252D] dark:bg-[#0B0C0E]/92">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 rounded-md text-[#5C5F66] hover:bg-[#EFEDE7] dark:hover:bg-[#1B1E25]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="hidden sm:inline text-[#888B93]">Clrbid</span>
              <span className="hidden sm:inline text-[#CECAC0] dark:text-[#333742]">/</span>
              <span className="font-semibold text-[#141517] dark:text-[#F3F2EE] truncate">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden md:inline font-mono text-[11px] text-[#888B93] tabular-nums">
              {lastSyncedLabel}
            </span>
            <Button variant="secondary" size="sm" onClick={onSyncNow} disabled={syncing}>
              <RefreshCw className={cn('h-3 w-3', syncing && 'animate-spin')} />
              <span>{syncing ? 'Syncing…' : 'Sync'}</span>
            </Button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-7 py-6">{children}</main>
      </div>
    </div>
  );
}
