import React, { useMemo, useState } from 'react';
import {
  ArrowUp,
  Download,
  Film,
  FolderLock,
  Heart,
  ListPlus,
  MoreVertical,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { PlatformIcon } from '../components/PlatformIcon';
import type { DownloadTask, LocalMediaItem, PlaylistItem } from '../types/media';
import { formatBytes, formatDuration, formatEta, formatSpeed } from '../utils/formatters';

interface PlayPageProps {
  tasks: DownloadTask[];
  library: LocalMediaItem[];
  playlists: PlaylistItem[];
  onPauseTask: (id: string) => void;
  onResumeTask: (id: string) => void;
  onCancelTask: (id: string) => void;
  onRemoveTask: (id: string) => void;
  onPrioritizeTask: (id: string) => void;
  onPlayItem: (item: LocalMediaItem, queue: LocalMediaItem[]) => void;
  onToggleFavorite: (id: string) => void;
  onExportItem: (item: LocalMediaItem) => void;
  onDeleteToTrash: (id: string) => void;
  onHideInVault: (id: string) => void;
  onCreatePlaylist: (name: string, itemIds: string[], existingId?: string) => Promise<PlaylistItem>;
  onDeletePlaylist: (id: string) => Promise<void>;
  onDownloadAgain: (url: string) => void;
}

type QueueFilter = 'all' | 'active' | 'paused' | 'failed';
type LibraryTab = 'all' | 'video' | 'audio' | 'recent' | 'favorites' | 'playlists';
type SortMode = 'date' | 'name' | 'size';

export const PlayPage: React.FC<PlayPageProps> = ({
  tasks,
  library,
  playlists,
  onPauseTask,
  onResumeTask,
  onCancelTask,
  onRemoveTask,
  onPrioritizeTask,
  onPlayItem,
  onToggleFavorite,
  onExportItem,
  onDeleteToTrash,
  onHideInVault,
  onCreatePlaylist,
  onDeletePlaylist,
  onDownloadAgain,
}) => {
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [libraryTab, setLibraryTab] = useState<LibraryTab>('all');
  const [sortMode, setSortMode] = useState<SortMode>('date');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuItemId, setMenuItemId] = useState<string | null>(null);
  const [playlistModalItem, setPlaylistModalItem] = useState<LocalMediaItem | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);

  const visibleTasks = useMemo(() => {
    const unfinished = tasks.filter((t) => t.status !== 'completed' && t.status !== 'canceled');
    if (queueFilter === 'active') {
      return unfinished.filter((t) => t.status === 'downloading' || t.status === 'queued');
    }
    if (queueFilter === 'paused') return unfinished.filter((t) => t.status === 'paused');
    if (queueFilter === 'failed') return unfinished.filter((t) => t.status === 'failed');
    return unfinished;
  }, [queueFilter, tasks]);

  const filteredLibrary = useMemo(() => {
    let items = [...library];

    if (libraryTab === 'video') items = items.filter((i) => i.kind === 'video');
    if (libraryTab === 'audio') items = items.filter((i) => i.kind === 'audio');
    if (libraryTab === 'favorites') items = items.filter((i) => i.isFavorite);
    if (libraryTab === 'recent') {
      items = items
        .filter((i) => i.lastPlayedAt)
        .sort((a, b) => (b.lastPlayedAt || 0) - (a.lastPlayedAt || 0));
    }
    if (libraryTab === 'playlists' && selectedPlaylistId) {
      const pl = playlists.find((p) => p.id === selectedPlaylistId);
      if (pl) {
        items = items.filter((i) => pl.itemIds.includes(i.id));
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      items = items.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.platformName.toLowerCase().includes(q) ||
          i.format.toLowerCase().includes(q)
      );
    }

    if (libraryTab !== 'recent') {
      items.sort((a, b) => {
        if (sortMode === 'name') return a.title.localeCompare(b.title);
        if (sortMode === 'size') return b.sizeBytes - a.sizeBytes;
        return b.createdAt - a.createdAt;
      });
    }

    return items;
  }, [library, libraryTab, playlists, searchQuery, selectedPlaylistId, sortMode]);

  const handleShareItem = async (item: LocalMediaItem) => {
    setMenuItemId(null);
    if (navigator.share) {
      try {
        if (item.blob) {
          const file = new File([item.blob], `${item.title}.${item.format.toLowerCase()}`, {
            type: item.mimeType,
          });
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ title: item.title, files: [file] });
            return;
          }
        }
        await navigator.share({ title: item.title, url: item.sourceUrl });
      } catch {
        // User canceled share sheet
      }
    } else {
      onExportItem(item);
    }
  };

  return (
    <div className="px-4 py-5 space-y-6 max-w-4xl mx-auto w-full">
      {/* DOWNLOADING SECTION (Inspired by Screenshot 5) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-bold font-display">
            Downloading ({visibleTasks.length})
          </h1>
          <div className="flex items-center gap-1 bg-stone-200/70 dark:bg-[#181818] p-1 rounded-xl">
            {(['all', 'active', 'paused', 'failed'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setQueueFilter(f)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize transition ${
                  queueFilter === f
                    ? 'bg-white dark:bg-[#292929] text-stone-900 dark:text-white'
                    : 'text-stone-500 dark:text-[#999999]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {visibleTasks.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-4 text-xs text-stone-500 dark:text-[#999999]">
            No active downloads in queue. Paste a link in Download to start.
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleTasks.map((task) => (
              <div
                key={task.id}
                className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-3 flex items-center gap-3.5"
              >
                <div className="w-24 aspect-video rounded-xl overflow-hidden bg-stone-200 dark:bg-[#121212] shrink-0 flex items-center justify-center border border-stone-200 dark:border-[#292929]">
                  {task.thumbnailUrl ? (
                    <img
                      src={task.thumbnailUrl}
                      alt={task.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <PlatformIcon platform={task.platform} className="w-7 h-7" />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <p className="text-sm font-medium truncate">
                    {task.title} ({task.quality})
                  </p>

                  {/* Progress Track */}
                  <div className="w-full h-1.5 rounded-full bg-stone-200 dark:bg-[#292929] overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        task.status === 'failed' ? 'bg-red-500' : 'bg-[#FFD21F]'
                      }`}
                      style={{ width: `${Math.min(100, task.progress)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-stone-500 dark:text-[#999999] font-mono-nums">
                    <span className="truncate">
                      {task.status === 'downloading'
                        ? `${formatSpeed(task.speedBytesPerSec)} · ETA ${formatEta(task.etaSeconds)}`
                        : task.status === 'failed'
                          ? task.errorMessage || 'Failed'
                          : task.status === 'paused'
                            ? 'Paused'
                            : 'Queued'}
                    </span>
                    <span className="shrink-0">{task.progress.toFixed(1)}%</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {(task.status === 'downloading' || task.status === 'queued') && (
                    <>
                      {task.status === 'queued' && (
                        <button
                          onClick={() => onPrioritizeTask(task.id)}
                          className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-xl text-stone-500 hover:text-[#FFD21F]"
                          aria-label="Prioritize download"
                          title="Prioritize"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => onPauseTask(task.id)}
                        className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-xl text-stone-600 dark:text-white hover:bg-stone-100 dark:hover:bg-[#292929]"
                        aria-label="Pause download"
                      >
                        <Pause className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  {(task.status === 'paused' || task.status === 'failed') && (
                    <button
                      onClick={() => onResumeTask(task.id)}
                      className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-xl text-[#FFD21F] hover:bg-[#292929]"
                      aria-label="Resume or retry download"
                    >
                      {task.status === 'failed' ? (
                        <RotateCcw className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4 fill-current" />
                      )}
                    </button>
                  )}
                  <button
                    onClick={() =>
                      task.status === 'failed' ? onRemoveTask(task.id) : onCancelTask(task.id)
                    }
                    className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-xl text-stone-400 hover:text-red-400"
                    aria-label="Cancel download"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* DOWNLOADED LIBRARY SECTION (Inspired by Screenshot 5) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold font-display">Downloaded</h2>
          <div className="flex items-center gap-1">
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort downloaded media"
              className="min-h-[38px] rounded-xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] px-2.5 text-xs text-stone-700 dark:text-[#CCCCCC]"
            >
              <option value="date">Sort: Date</option>
              <option value="name">Sort: Name</option>
              <option value="size">Sort: Size</option>
            </select>
            <button
              onClick={() => setSearchOpen((s) => !s)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-stone-600 dark:text-white hover:bg-stone-200/60 dark:hover:bg-[#191919]"
              aria-label="Search downloaded files"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
        </div>

        {searchOpen && (
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search library by title, format, or platform..."
            className="w-full min-h-[42px] rounded-xl bg-white dark:bg-[#191919] border border-stone-300 dark:border-[#292929] px-4 text-sm focus:outline-none focus:border-[#FFD21F]"
          />
        )}

        {/* Library Category Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              ['all', 'All Videos & Audio'],
              ['video', 'Videos'],
              ['audio', 'Music'],
              ['recent', 'Recently Played'],
              ['favorites', 'Favorites'],
              ['playlists', 'Playlists'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setLibraryTab(id);
                if (id !== 'playlists') setSelectedPlaylistId(null);
              }}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition ${
                libraryTab === id
                  ? 'bg-[#FFD21F] text-[#121212] font-semibold'
                  : 'bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] text-stone-600 dark:text-[#999999]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Playlists Strip when Playlists tab active */}
        {libraryTab === 'playlists' && (
          <div className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Your Playlists</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="New playlist name"
                  className="rounded-lg bg-stone-100 dark:bg-[#121212] border border-stone-200 dark:border-[#292929] px-2.5 py-1.5 text-xs w-36"
                />
                <button
                  onClick={() => {
                    if (!newPlaylistName.trim()) return;
                    void onCreatePlaylist(newPlaylistName, []);
                    setNewPlaylistName('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#FFD21F] text-[#121212] text-xs font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create
                </button>
              </div>
            </div>

            {playlists.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-[#999999]">
                No playlists yet. Create one above and add tracks via the ⋮ menu.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {playlists.map((pl) => (
                  <div
                    key={pl.id}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                      selectedPlaylistId === pl.id
                        ? 'border-[#FFD21F] bg-[#FFD21F]/10'
                        : 'border-stone-200 dark:border-[#292929]'
                    }`}
                  >
                    <button
                      onClick={() =>
                        setSelectedPlaylistId(selectedPlaylistId === pl.id ? null : pl.id)
                      }
                      className="font-medium"
                    >
                      {pl.name} ({pl.itemIds.length})
                    </button>
                    <button
                      onClick={() => void onDeletePlaylist(pl.id)}
                      className="text-stone-400 hover:text-red-400"
                      aria-label={`Delete playlist ${pl.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Media List Rows (matching Screenshot 5 layout) */}
        {filteredLibrary.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-8 text-center space-y-2">
            <p className="text-sm font-semibold">No downloaded media yet</p>
            <p className="text-xs text-stone-500 dark:text-[#999999]">
              Downloaded videos and MP3s stay saved locally for offline HTML5 playback.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredLibrary.map((item) => (
              <div
                key={item.id}
                className="relative flex items-center gap-3.5 rounded-2xl bg-white dark:bg-[#191919]/60 border border-transparent hover:border-stone-200 dark:hover:border-[#292929] p-2 transition"
              >
                {/* Thumbnail */}
                <button
                  onClick={() => onPlayItem(item, filteredLibrary)}
                  className="relative w-32 sm:w-36 aspect-video rounded-xl overflow-hidden bg-stone-200 dark:bg-[#191919] border border-stone-200 dark:border-[#292929] shrink-0 flex items-center justify-center group"
                >
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : item.kind === 'audio' ? (
                    <Music className="w-8 h-8 text-[#FFD21F]" />
                  ) : (
                    <Film className="w-8 h-8 text-[#FFD21F]" />
                  )}
                  <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                    <Play className="w-7 h-7 text-white fill-white" />
                  </div>
                </button>

                {/* Metadata */}
                <button
                  onClick={() => onPlayItem(item, filteredLibrary)}
                  className="flex-1 min-w-0 text-left space-y-1.5"
                >
                  <p className="text-sm font-medium leading-snug line-clamp-2 text-stone-900 dark:text-white">
                    {item.title} ({item.quality})
                  </p>
                  <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-[#999999] font-mono-nums">
                    {item.kind === 'audio' ? (
                      <Music className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Film className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{formatDuration(item.durationSec)}</span>
                    <span aria-hidden="true">|</span>
                    <span>{formatBytes(item.sizeBytes)}</span>
                  </div>
                </button>

                {/* Favorite & Action Menu */}
                <div className="flex items-center shrink-0">
                  <button
                    onClick={() => onToggleFavorite(item.id)}
                    className={`min-h-[44px] min-w-[38px] flex items-center justify-center rounded-xl ${
                      item.isFavorite ? 'text-[#FFD21F]' : 'text-stone-400 dark:text-[#666]'
                    }`}
                    aria-label="Toggle favorite"
                  >
                    <Heart className={`w-4 h-4 ${item.isFavorite ? 'fill-current' : ''}`} />
                  </button>

                  <button
                    onClick={() => setMenuItemId(menuItemId === item.id ? null : item.id)}
                    className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-stone-500 dark:text-[#999999] hover:text-stone-900 dark:hover:text-white"
                    aria-label="Media options"
                  >
                    <MoreVertical className="w-5 h-5" />
                  </button>
                </div>

                {/* Context Menu */}
                {menuItemId === item.id && (
                  <div className="absolute right-3 top-14 z-30 w-48 rounded-2xl bg-white dark:bg-[#181818] border border-stone-200 dark:border-[#292929] shadow-2xl py-1.5 text-xs">
                    <button
                      onClick={() => {
                        setMenuItemId(null);
                        onPlayItem(item, filteredLibrary);
                      }}
                      className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 hover:bg-stone-100 dark:hover:bg-[#292929]"
                    >
                      <Play className="w-3.5 h-3.5 text-[#FFD21F]" />
                      Play Media
                    </button>
                    <button
                      onClick={() => {
                        setMenuItemId(null);
                        onExportItem(item);
                      }}
                      className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 hover:bg-stone-100 dark:hover:bg-[#292929]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Save File to Device
                    </button>
                    <button
                      onClick={() => void handleShareItem(item)}
                      className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 hover:bg-stone-100 dark:hover:bg-[#292929]"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Share File
                    </button>
                    <button
                      onClick={() => {
                        setMenuItemId(null);
                        setPlaylistModalItem(item);
                      }}
                      className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 hover:bg-stone-100 dark:hover:bg-[#292929]"
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                      Add to Playlist
                    </button>
                    <button
                      onClick={() => {
                        setMenuItemId(null);
                        onHideInVault(item.id);
                      }}
                      className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 hover:bg-stone-100 dark:hover:bg-[#292929]"
                    >
                      <FolderLock className="w-3.5 h-3.5" />
                      Move to Private Vault
                    </button>
                    <button
                      onClick={() => {
                        setMenuItemId(null);
                        onDownloadAgain(item.sourceUrl);
                      }}
                      className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 hover:bg-stone-100 dark:hover:bg-[#292929]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Download Again
                    </button>
                    <button
                      onClick={() => {
                        setMenuItemId(null);
                        onDeleteToTrash(item.id);
                      }}
                      className="w-full px-3.5 py-2.5 text-left flex items-center gap-2.5 text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete to Trash
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add-to-Playlist Modal */}
      {playlistModalItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#181818] border border-stone-200 dark:border-[#292929] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Add to Playlist</h3>
              <button
                onClick={() => setPlaylistModalItem(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {playlists.map((pl) => {
                const includes = pl.itemIds.includes(playlistModalItem.id);
                return (
                  <button
                    key={pl.id}
                    onClick={async () => {
                      const nextIds = includes
                        ? pl.itemIds.filter((id) => id !== playlistModalItem.id)
                        : [...pl.itemIds, playlistModalItem.id];
                      await onCreatePlaylist(pl.name, nextIds, pl.id);
                      setPlaylistModalItem(null);
                    }}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-stone-200 dark:border-[#292929] flex items-center justify-between text-xs"
                  >
                    <span>{pl.name}</span>
                    <span className="text-[#FFD21F] font-semibold">
                      {includes ? 'Added' : 'Add'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2 pt-2 border-t border-stone-200 dark:border-[#292929]">
              <input
                type="text"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                placeholder="Or new playlist name..."
                className="flex-1 rounded-xl bg-stone-100 dark:bg-[#121212] border border-stone-200 dark:border-[#292929] px-3 py-2 text-xs"
              />
              <button
                onClick={async () => {
                  if (!newPlaylistName.trim()) return;
                  await onCreatePlaylist(newPlaylistName, [playlistModalItem.id]);
                  setNewPlaylistName('');
                  setPlaylistModalItem(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#FFD21F] text-[#121212] text-xs font-bold"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
