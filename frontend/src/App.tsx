import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { AiAssistantModal } from './components/AiAssistantModal';
import { AuthModal } from './components/AuthModal';
import { CommandPalette } from './components/CommandPalette';
import { Layout } from './components/Layout';
import { TenderDetailDrawer } from './components/TenderDetailDrawer';
import { Skeleton, ToastContainer, type ToastItem } from './components/ui/Primitives';
import { api, getAuthToken } from './lib/api';
import type { DashboardOverview, User } from './types';

// Route-level code splitting (keeps initial JS bundle lean!)
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const WorkspacePage = lazy(() => import('./pages/WorkspacePage').then((m) => ({ default: m.WorkspacePage })));
const AlertsPage = lazy(() => import('./pages/AlertsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-64" />
      <div className="grid sm:grid-cols-4 gap-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

function DeepLinkTenderTrigger({ onOpen }: { onOpen: (id: number) => void }) {
  const { id } = useParams();
  useEffect(() => {
    if (id && /^\d+$/.test(id)) onOpen(Number(id));
  }, [id, onOpen]);
  return null;
}

export default function App() {
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState<DashboardOverview | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [unreadInboxCount, setUnreadInboxCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const [selectedTenderId, setSelectedTenderId] = useState<number | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiContextTender, setAiContextTender] = useState<{ id: number; title: string } | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tenderscope_theme') === 'dark';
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
    }, 4000);
  }, []);

  // Global Cmd+K / Ctrl+K listener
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
      localStorage.setItem('tenderscope_theme', darkMode ? 'dark' : 'light');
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

  const handleAskAiAboutTender = (id: number, title: string) => {
    setAiContextTender({ id, title });
    setAiOpen(true);
  };

  return (
    <Layout
      onOpenAi={() => {
        setAiContextTender(null);
        setAiOpen(true);
      }}
      onOpenCommandPalette={() => setCmdOpen(true)}
      onOpenAuth={() => setAuthOpen(true)}
      onSyncNow={handleSyncNow}
      syncing={syncing}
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
                syncing={syncing}
                onSyncNow={handleSyncNow}
                onSelectTender={setSelectedTenderId}
                onExploreWithFilter={handleExploreWithFilter}
                onOpenAi={() => {
                  setAiContextTender(null);
                  setAiOpen(true);
                }}
              />
            }
          />
          <Route
            path="/explore"
            element={
              <ExplorePage
                onSelectTender={setSelectedTenderId}
                onSavedChanged={loadWorkspaceCounts}
                onToast={pushToast}
              />
            }
          />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route
            path="/workspace"
            element={
              <WorkspacePage
                onSelectTender={setSelectedTenderId}
                onExplore={() => navigate('/explore?status=open')}
                onSavedChanged={loadWorkspaceCounts}
                onToast={pushToast}
              />
            }
          />
          <Route
            path="/alerts"
            element={
              <AlertsPage
                onViewMatchingTenders={handleExploreWithFilter}
                onSelectTender={setSelectedTenderId}
                onInboxChanged={loadWorkspaceCounts}
                onToast={pushToast}
              />
            }
          />
          <Route
            path="/settings"
            element={
              <SettingsPage
                darkMode={darkMode}
                onToggleDarkMode={() => setDarkMode((d) => !d)}
                onSyncComplete={() => {
                  loadOverview();
                  loadWorkspaceCounts();
                }}
                onToast={pushToast}
              />
            }
          />
          <Route
            path="/tenders/:id"
            element={
              <>
                <DeepLinkTenderTrigger onOpen={setSelectedTenderId} />
                <ExplorePage
                  onSelectTender={setSelectedTenderId}
                  onSavedChanged={loadWorkspaceCounts}
                  onToast={pushToast}
                />
              </>
            }
          />
        </Routes>
      </Suspense>

      <TenderDetailDrawer
        tenderId={selectedTenderId}
        onClose={() => setSelectedTenderId(null)}
        onAskAiAboutTender={handleAskAiAboutTender}
        onSavedChanged={loadWorkspaceCounts}
        onTenderEnriched={loadOverview}
        onToast={pushToast}
      />

      <AiAssistantModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        contextTender={aiContextTender}
        onClearContext={() => setAiContextTender(null)}
        onSelectTender={setSelectedTenderId}
      />

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onSelectTender={setSelectedTenderId}
        onOpenAi={() => {
          setAiContextTender(null);
          setAiOpen(true);
        }}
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
