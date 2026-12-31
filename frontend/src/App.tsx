import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { AuthModal } from './components/AuthModal';
import { CommandPalette } from './components/CommandPalette';
import { Layout } from './components/Layout';
import { Skeleton, ToastContainer, type ToastItem } from './components/ui/Primitives';
import { api, getAuthToken } from './lib/api';
import { formatDate } from './lib/format';
import type { DashboardOverview, User } from './types';

// Route-level code splitting for crisp performance
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const TenderDetailPage = lazy(() => import('./pages/TenderDetailPage'));
const CopilotPage = lazy(() => import('./pages/CopilotPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const WorkspacePage = lazy(() => import('./pages/WorkspacePage').then((m) => ({ default: m.WorkspacePage })));
const AlertsPage = lazy(() => import('./pages/AlertsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function PageFallback() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-80 w-full" />
    </div>
  );
}

export default function App() {
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState<DashboardOverview | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [unreadInboxCount, setUnreadInboxCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const [cmdOpen, setCmdOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('clrbid_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((title: string, description?: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('clrbid_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const loadOverview = useCallback(() => {
    setDashboardLoading(true);
    api
      .getDashboardOverview()
      .then(setDashboardData)
      .catch((err) => pushToast('Backend connection error', err.message, 'error'))
      .finally(() => setDashboardLoading(false));
  }, [pushToast]);

  const loadWorkspaceCounts = useCallback(() => {
    api.getMe().then(setCurrentUser).catch(() => {});
    api.listSavedTenders().then((l) => setSavedCount(l.length)).catch(() => {});
    api.listAlertInbox().then((n) => setUnreadInboxCount(n.filter((x) => !x.is_read).length)).catch(() => {});
  }, []);

  useEffect(() => {
    loadOverview();
    loadWorkspaceCounts();
  }, [loadOverview, loadWorkspaceCounts]);

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const runs = await api.triggerSync();
      const totalFetched = runs.reduce((acc, r) => acc + r.fetched_count, 0);
      pushToast('Synchronisation complete', `Verified ${totalFetched} official portal records.`, 'success');
      loadOverview();
      loadWorkspaceCounts();
    } catch (err: any) {
      pushToast('Sync failed', err.message, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleExploreWithFilter = (preset: Record<string, string>) => {
    const sp = new URLSearchParams();
    Object.entries(preset).forEach(([k, v]) => {
      if (v) sp.set(k, v);
    });
    const qs = sp.toString();
    navigate(qs ? `/explore?${qs}` : '/explore');
  };

  const lastSyncedLabel = dashboardData?.last_synced_at
    ? `Synced ${formatDate(dashboardData.last_synced_at, true)}`
    : 'Verified 31 Dec 2026';

  return (
    <Layout
      onOpenCommandPalette={() => setCmdOpen(true)}
      onOpenAuth={() => setAuthOpen(true)}
      onSyncNow={handleSyncNow}
      syncing={syncing}
      lastSyncedLabel={lastSyncedLabel}
      savedCount={savedCount}
      unreadInboxCount={unreadInboxCount}
      currentUser={currentUser}
      darkMode={darkMode}
      onToggleDarkMode={() => setDarkMode((d) => !d)}
    >
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route
            path="/"
            element={
              <DashboardPage
                data={dashboardData}
                loading={dashboardLoading}
                onExploreWithFilter={handleExploreWithFilter}
              />
            }
          />
          <Route
            path="/explore"
            element={<ExplorePage onSavedChanged={loadWorkspaceCounts} onToast={pushToast} />}
          />
          <Route
            path="/tenders/:id"
            element={
              <TenderDetailPage
                onSavedChanged={loadWorkspaceCounts}
                onTenderEnriched={loadOverview}
                onToast={pushToast}
              />
            }
          />
          <Route path="/copilot" element={<CopilotPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route
            path="/workspace"
            element={<WorkspacePage onSavedChanged={loadWorkspaceCounts} onToast={pushToast} />}
          />
          <Route
            path="/alerts"
            element={
              <AlertsPage
                onViewMatchingTenders={handleExploreWithFilter}
                onInboxChanged={loadWorkspaceCounts}
                onToast={pushToast}
              />
            }
          />
          <Route
            path="/settings"
            element={
              <SettingsPage
                onSyncComplete={() => {
                  loadOverview();
                  loadWorkspaceCounts();
                }}
                onToast={pushToast}
              />
            }
          />
        </Routes>
      </Suspense>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onSyncNow={handleSyncNow}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        currentUser={currentUser}
        isAuthenticated={Boolean(getAuthToken())}
        onAuthChanged={() => {
          loadWorkspaceCounts();
          loadOverview();
        }}
        onToast={pushToast}
      />

      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
    </Layout>
  );
}
