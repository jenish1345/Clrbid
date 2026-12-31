import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Bookmark,
  Command,
  Compass,
  LayoutDashboard,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { User } from '../types';
import { Button, cn } from './ui/Primitives';

interface LayoutProps {
  onOpenAi: () => void;
  onOpenCommandPalette: () => void;
  onOpenAuth: () => void;
  onSyncNow: () => void;
  syncing: boolean;
  savedCount: number;
  unreadInboxCount: number;
  currentUser: User | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/explore', label: 'Explore Tenders', icon: Compass },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/workspace', label: 'Workspace', icon: Bookmark, key: 'saved' },
  { to: '/alerts', label: 'Alerts', icon: Bell, key: 'alerts' },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Layout({
  onOpenAi,
  onOpenCommandPalette,
  onOpenAuth,
  onSyncNow,
  syncing,
  savedCount,
  unreadInboxCount,
  currentUser,
  darkMode,
  onToggleDarkMode,
  children,
}: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F7FC] text-[#0D1B33] dark:bg-[#070B14] dark:text-slate-100 transition-colors">
      {/* Executive ClearBid-inspired Sticky Glass Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-[#DCE6F4]/90 bg-white/88 backdrop-blur-xl dark:border-slate-800/90 dark:bg-[#0B1220]/90">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: Refined Brand Wordmark + Pill Navigation */}
          <div className="flex items-center gap-6 min-w-0">
            <NavLink to="/" className="flex items-center gap-2.5 shrink-0 group">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#002046] text-white shadow-[0_4px_12px_-2px_rgba(0,32,70,0.45)] group-hover:scale-[1.03] transition-transform dark:bg-[#2563EB]">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M4 6h16M4 12h10M4 18h7" strokeLinecap="round" />
                  <circle cx="17.5" cy="15.5" r="3.5" className="stroke-sky-300 dark:stroke-white" />
                  <path d="m20.5 18.5 1.5 1.5" strokeLinecap="round" className="stroke-sky-300 dark:stroke-white" />
                </svg>
              </div>
              <div className="leading-tight whitespace-nowrap">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-[15px] font-bold tracking-tight text-[#002046] dark:text-white">
                    TenderScope
                  </span>
                  <span className="rounded-md bg-[#EAF2FB] border border-[#C5DAF5] px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#002046] dark:bg-blue-950/70 dark:border-blue-800 dark:text-blue-300">
                    AI
                  </span>
                </div>
              </div>
            </NavLink>

            <nav
              className="hidden lg:flex items-center gap-1 rounded-xl bg-[#F3F7FC] p-1 border border-[#DCE6F4]/80 dark:bg-slate-900/90 dark:border-slate-800"
              aria-label="Main navigation"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap',
                        isActive
                          ? 'bg-[#002046] text-white shadow-xs dark:bg-white dark:text-[#002046]'
                          : 'text-[#243A61] hover:text-[#002046] hover:bg-white/80 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800'
                      )
                    }
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                    {item.key === 'saved' && savedCount > 0 && (
                      <span className="ml-0.5 rounded-full bg-[#E4EEFA] px-1.5 py-0 text-[10px] font-bold tabular-nums text-[#002046] dark:bg-blue-500/20 dark:text-blue-300">
                        {savedCount}
                      </span>
                    )}
                    {item.key === 'alerts' && unreadInboxCount > 0 && (
                      <span className="ml-0.5 rounded-full bg-rose-500 px-1.5 py-0 text-[10px] font-bold tabular-nums text-white">
                        {unreadInboxCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Right: Cmd+K, Sync, AI Assistant, Account, Theme */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onOpenCommandPalette}
              className="hidden xl:inline-flex items-center gap-2.5 h-8.5 rounded-xl border border-[#DCE6F4] bg-[#F3F7FC]/80 px-3 text-xs text-[#243A61] hover:border-[#002046]/30 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer whitespace-nowrap transition-all"
              title="Open Command Palette (Cmd+K)"
            >
              <Command className="h-3.5 w-3.5 text-[#243A61]/70" />
              <span>Quick jump…</span>
              <kbd className="rounded-md border border-[#DCE6F4] bg-white px-1.5 py-0.5 text-[10px] font-mono font-medium text-[#002046] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                ⌘K
              </kbd>
            </button>

            <Button
              variant="secondary"
              size="sm"
              onClick={onSyncNow}
              disabled={syncing}
              title="Sync live government tender feeds"
              className="hidden sm:inline-flex whitespace-nowrap"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
              <span>{syncing ? 'Syncing…' : 'Sync'}</span>
            </Button>

            <Button variant="primary" size="sm" onClick={onOpenAi} className="whitespace-nowrap">
              <Sparkles className="h-3.5 w-3.5 text-sky-300 dark:text-white" />
              <span className="hidden sm:inline">AI Copilot</span>
            </Button>

            <button
              onClick={onOpenAuth}
              className="hidden md:inline-flex items-center gap-1.5 h-8.5 rounded-xl border border-[#DCE6F4] bg-white px-2.5 text-xs font-medium text-[#0D1B33] hover:bg-[#EAF2FB] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer whitespace-nowrap max-w-[135px] transition-colors"
              title={currentUser?.email || 'Account'}
            >
              <UserCircle2 className="h-4 w-4 text-[#002046] dark:text-blue-400 shrink-0" />
              <span className="truncate">{currentUser?.full_name.split(' ')[0] || 'Account'}</span>
            </button>

            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleDarkMode}
              title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label="Toggle color theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-[#DCE6F4] bg-white px-4 py-3 shadow-xl dark:border-slate-800 dark:bg-[#0B1220]">
            <div className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold',
                        isActive
                          ? 'bg-[#002046] text-white dark:bg-white dark:text-[#002046]'
                          : 'text-[#243A61] hover:bg-[#EAF2FB] dark:text-slate-300 dark:hover:bg-slate-800'
                      )
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 animate-fade-up">{children}</main>

      {/* Subtle Executive Footer */}
      <footer className="mt-8 border-t border-[#DCE6F4]/80 bg-white/70 py-4 dark:border-slate-800/80 dark:bg-[#0B1220]/70">
        <div className="mx-auto flex max-w-[1440px] flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 text-[11px] text-[#243A61]/80 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>
              <strong>TenderScope AI</strong> · Zero-Fabrication Indian Public Procurement Intelligence · Reference Date: 31 Dec 2026
            </span>
          </div>
          <div>All tenders traceable to official portals · Press <kbd className="font-mono px-1 rounded bg-[#EAF2FB] text-[#002046] dark:bg-slate-800 dark:text-slate-200">⌘K</kbd> anytime</div>
        </div>
      </footer>
    </div>
  );
}
