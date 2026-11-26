import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { downloadManager } from '../download/downloadManager';
import { useSettings } from '../settings/SettingsContext';
import {
  deleteFirestoreDownload,
  syncDownloadRecordToFirestore,
  syncPlaylistToFirestore,
  toggleFirestoreFavorite,
} from '../services/firebase';
import {
  clearAllDownloads,
  deletePlaylist,
  emptyTrash,
  getAllLocalMedia,
  getAllTrash,
  getPlaylists,
  moveDownloadToVault,
  moveMediaToTrash,
  permanentlyDeleteTrashItem,
  restoreFromTrash,
  saveLocalMedia,
  savePlaylist,
} from '../services/indexedDb';
import type {
  DownloadTask,
  LocalMediaItem,
  MediaFormat,
  MediaMetadata,
  PlaylistItem,
  TrashItem,
} from '../types/media';

export function useDownloadManager() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [library, setLibrary] = useState<LocalMediaItem[]>([]);
  const [trash, setTrash] = useState<TrashItem[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const refreshStorage = useCallback(async () => {
    const [media, trashList, pl] = await Promise.all([
      getAllLocalMedia(),
      getAllTrash(),
      getPlaylists(),
    ]);
    setLibrary(media);
    setTrash(trashList);
    setPlaylists(pl);
  }, []);

  useEffect(() => {
    void refreshStorage();
    const unsubTasks = downloadManager.subscribe(setTasks);
    const unsubCompleted = downloadManager.onCompleted((item) => {
      void refreshStorage();
      if (user && user.emailVerified) {
        void syncDownloadRecordToFirestore(user.uid, item).catch((err) =>
          console.error('Firestore download sync error:', err)
        );
      }
      setToastMessage(`Saved "${item.title}" to Play Library.`);
    });

    return () => {
      unsubTasks();
      unsubCompleted();
    };
  }, [refreshStorage, user]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const startDownload = useCallback(
    (metadata: MediaMetadata, format: MediaFormat, forceDuplicate = false) => {
      // Check Wi-Fi only preference if browser exposes NetworkInformation
      const navConn = (navigator as unknown as { connection?: { type?: string } }).connection;
      if (settings.wifiOnly && navConn?.type === 'cellular') {
        setToastMessage('Wi-Fi Only mode is enabled. Switch to Wi-Fi or update Download Settings.');
        return { started: false, reason: 'wifi_only' as const };
      }

      if (!forceDuplicate) {
        const dupTask = downloadManager.hasDuplicate(metadata.sourceUrl, format.quality);
        const dupLib = library.find(
          (i) => i.sourceUrl === metadata.sourceUrl && i.quality === format.quality
        );
        if (dupTask || dupLib) {
          return { started: false, reason: 'duplicate' as const };
        }
      }

      downloadManager.enqueue(metadata, format, {
        notify: settings.notificationsEnabled,
      });
      setToastMessage(`Downloading ${metadata.title} (${format.quality})...`);
      return { started: true as const };
    },
    [library, settings.notificationsEnabled, settings.wifiOnly]
  );

  const toggleFavorite = useCallback(
    async (id: string) => {
      const target = library.find((i) => i.id === id);
      if (!target) return;
      const updated = { ...target, isFavorite: !target.isFavorite };
      await saveLocalMedia(updated);
      await refreshStorage();
      if (user && user.emailVerified) {
        await toggleFirestoreFavorite(user.uid, id, updated.isFavorite);
      }
    },
    [library, refreshStorage, user]
  );

  const markPlayed = useCallback(
    async (id: string) => {
      const target = library.find((i) => i.id === id);
      if (!target) return;
      await saveLocalMedia({ ...target, lastPlayedAt: Date.now() });
      await refreshStorage();
    },
    [library, refreshStorage]
  );

  const deleteToTrash = useCallback(
    async (id: string) => {
      await moveMediaToTrash(id);
      await refreshStorage();
      if (user && user.emailVerified) {
        await deleteFirestoreDownload(user.uid, id).catch(() => {});
      }
      setToastMessage('Moved to Trash. You can restore it from Settings > Recover deleted files.');
    },
    [refreshStorage, user]
  );

  const restoreTrashItem = useCallback(
    async (id: string) => {
      const restored = await restoreFromTrash(id);
      await refreshStorage();
      if (restored && user && user.emailVerified) {
        await syncDownloadRecordToFirestore(user.uid, restored).catch(() => {});
      }
    },
    [refreshStorage, user]
  );

  const removeTrashForever = useCallback(
    async (id: string) => {
      await permanentlyDeleteTrashItem(id);
      await refreshStorage();
    },
    [refreshStorage]
  );

  const clearTrashAll = useCallback(async () => {
    await emptyTrash();
    await refreshStorage();
  }, [refreshStorage]);

  const clearHistoryAll = useCallback(async () => {
    await clearAllDownloads();
    await refreshStorage();
  }, [refreshStorage]);

  const hideInVault = useCallback(
    async (id: string) => {
      await moveDownloadToVault(id);
      await refreshStorage();
      setToastMessage('Moved media to Private Vault.');
    },
    [refreshStorage]
  );

  const createOrUpdatePlaylist = useCallback(
    async (name: string, itemIds: string[], existingId?: string) => {
      const now = Date.now();
      const playlist: PlaylistItem = {
        id: existingId || `pl_${now}_${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim().slice(0, 80) || 'My Playlist',
        itemIds: itemIds.slice(0, 100),
        createdAt: now,
        updatedAt: now,
      };
      await savePlaylist(playlist);
      await refreshStorage();
      if (user && user.emailVerified) {
        await syncPlaylistToFirestore(user.uid, playlist).catch(() => {});
      }
      return playlist;
    },
    [refreshStorage, user]
  );

  const removePlaylist = useCallback(
    async (id: string) => {
      await deletePlaylist(id);
      await refreshStorage();
    },
    [refreshStorage]
  );

  return {
    tasks,
    library,
    trash,
    playlists,
    toastMessage,
    clearToast: () => setToastMessage(null),
    startDownload,
    pauseTask: (id: string) => downloadManager.pause(id),
    resumeTask: (id: string) => downloadManager.resume(id),
    cancelTask: (id: string) => downloadManager.cancel(id),
    removeTask: (id: string) => downloadManager.removeTask(id),
    prioritizeTask: (id: string) => downloadManager.prioritize(id),
    exportItemToDevice: (item: LocalMediaItem) => downloadManager.triggerBrowserFileSave(item),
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
    refreshStorage,
  };
}
