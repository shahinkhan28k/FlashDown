import React, { Suspense, lazy, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FormatBottomSheet } from './components/FormatBottomSheet';
import { ShareSheetSimulator } from './components/ShareSheetSimulator';
import { useDownloadManager } from './hooks/useDownloadManager';
import { AppShell } from './layouts/AppShell';
import { DownloadPage } from './pages/DownloadPage';
import { MediaPlayerModal } from './player/MediaPlayerModal';
import { inspectMediaUrl } from './services/apiClient';
import { SettingsProvider } from './settings/SettingsContext';
import type { LocalMediaItem, ProviderInspectResult } from './types/media';

const PlayPage = lazy(() => import('./pages/PlayPage').then((m) => ({ default: m.PlayPage })));
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const ShareTargetPage = lazy(() =>
  import('./pages/ShareTargetPage').then((m) => ({ default: m.ShareTargetPage }))
);
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

const FlashDownRoutes: React.FC = () => {
  const navigate = useNavigate();
  const {
    tasks,
    library,
    trash,
    playlists,
    toastMessage,
    clearToast,
    startDownload,
    pauseTask,
    resumeTask,
    cancelTask,
    removeTask,
    prioritizeTask,
    exportItemToDevice,
    toggleFavorite,
    markPlayed,
    deleteToTrash,
    restoreTrashItem,
    removeTrashForever,
    clearTrashAll,
    clearHistoryAll,
    hideInVault,
    createOrUpdatePlaylist,
    removePlaylist,
  } = useDownloadManager();

  const [inspectResult, setInspectResult] = useState<ProviderInspectResult | null>(null);
  const [playingItem, setPlayingItem] = useState<LocalMediaItem | null>(null);
  const [playingQueue, setPlayingQueue] = useState<LocalMediaItem[]>([]);
  const [shareSimOpen, setShareSimOpen] = useState(false);

  const activeDownloadsCount = tasks.filter(
    (t) => t.status === 'downloading' || t.status === 'queued'
  ).length;

  const handleDownloadAgain = async (url: string) => {
    try {
      const res = await inspectMediaUrl(url);
      setInspectResult(res);
    } catch {
      // Ignore if URL unavailable
    }
  };

  return (
    <AppShell
      activeDownloadsCount={activeDownloadsCount}
      toastMessage={toastMessage}
      onClearToast={clearToast}
      onOpenShareSimulator={() => setShareSimOpen(true)}
    >
      <Suspense
        fallback={
          <div className="p-8 text-center text-xs text-stone-500 dark:text-[#999999]">
            Loading view...
          </div>
        }
      >
        <Routes>
        <Route
          path="/"
          element={
            <DownloadPage
              onInspectResult={setInspectResult}
              recentTasks={tasks}
            />
          }
        />
        <Route
          path="/play"
          element={
            <PlayPage
              tasks={tasks}
              library={library}
              playlists={playlists}
              onPauseTask={pauseTask}
              onResumeTask={resumeTask}
              onCancelTask={cancelTask}
              onRemoveTask={removeTask}
              onPrioritizeTask={prioritizeTask}
              onPlayItem={(item, queue) => {
                setPlayingItem(item);
                setPlayingQueue(queue);
              }}
              onToggleFavorite={(id) => void toggleFavorite(id)}
              onExportItem={exportItemToDevice}
              onDeleteToTrash={(id) => void deleteToTrash(id)}
              onHideInVault={(id) => void hideInVault(id)}
              onCreatePlaylist={createOrUpdatePlaylist}
              onDeletePlaylist={removePlaylist}
              onDownloadAgain={(url) => void handleDownloadAgain(url)}
            />
          }
        />
        <Route
          path="/settings"
          element={
            <SettingsPage
              library={library}
              trash={trash}
              onRestoreTrash={restoreTrashItem}
              onDeleteTrashForever={removeTrashForever}
              onEmptyTrash={clearTrashAll}
              onClearHistory={clearHistoryAll}
              onOpenShareSimulator={() => setShareSimOpen(true)}
              onPlayLocalItem={(item) => {
                setPlayingItem(item);
                setPlayingQueue([item]);
              }}
            />
          }
        />
        <Route
          path="/share-target"
          element={
            <ShareTargetPage
              onStartDownload={(res, fmt) =>
                res.metadata ? startDownload(res.metadata, fmt) : { started: false }
              }
              onOpenFormatSheet={setInspectResult}
            />
          }
        />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      <FormatBottomSheet
        result={inspectResult}
        onClose={() => setInspectResult(null)}
        onStartDownload={(format, force) =>
          inspectResult?.metadata
            ? startDownload(inspectResult.metadata, format, force)
            : { started: false }
        }
        onOpenStatusSaver={() => navigate('/settings?tool=whatsapp')}
      />

      <MediaPlayerModal
        item={playingItem}
        playlist={playingQueue}
        onSelectTrack={setPlayingItem}
        onClose={() => setPlayingItem(null)}
        onPlayed={(id) => void markPlayed(id)}
      />

      <ShareSheetSimulator
        open={shareSimOpen}
        onClose={() => setShareSimOpen(false)}
      />
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SettingsProvider>
            <BrowserRouter>
              <FlashDownRoutes />
            </BrowserRouter>
          </SettingsProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
