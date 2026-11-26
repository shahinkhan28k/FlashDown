import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  LocalMediaItem,
  PlaylistItem,
  TrashItem,
  UserSettings,
  VaultItem,
} from '../types/media';

interface FlashDownDB extends DBSchema {
  downloads: {
    key: string;
    value: LocalMediaItem;
    indexes: { 'by-created': number };
  };
  trash: {
    key: string;
    value: TrashItem;
  };
  vault: {
    key: string;
    value: VaultItem;
  };
  playlists: {
    key: string;
    value: PlaylistItem;
  };
  kv: {
    key: string;
    value: unknown;
  };
}

let dbPromise: Promise<IDBPDatabase<FlashDownDB>> | null = null;

function getDb(): Promise<IDBPDatabase<FlashDownDB>> {
  if (!dbPromise) {
    dbPromise = openDB<FlashDownDB>('flashdown_db', 1, {
      upgrade(db) {
        const dlStore = db.createObjectStore('downloads', { keyPath: 'id' });
        dlStore.createIndex('by-created', 'createdAt');
        db.createObjectStore('trash', { keyPath: 'id' });
        db.createObjectStore('vault', { keyPath: 'id' });
        db.createObjectStore('playlists', { keyPath: 'id' });
        db.createObjectStore('kv');
      },
    });
  }
  return dbPromise;
}

export const DEFAULT_SETTINGS: UserSettings = {
  wifiOnly: false,
  mobileDataWarning: true,
  maxConcurrentDownloads: 3,
  defaultVideoQuality: '720p',
  defaultAudioQuality: '192kbps',
  autoDetectClipboard: true,
  autoDownloadSharedLinks: true,
  theme: 'dark',
  language: 'en',
  notificationsEnabled: false,
  storageFolderLabel: 'Browser App Storage (IndexedDB)',
};

export async function saveLocalMedia(item: LocalMediaItem): Promise<void> {
  const db = await getDb();
  await db.put('downloads', item);
}

export async function getAllLocalMedia(): Promise<LocalMediaItem[]> {
  const db = await getDb();
  const items = await db.getAll('downloads');
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getLocalMediaById(id: string): Promise<LocalMediaItem | undefined> {
  const db = await getDb();
  return db.get('downloads', id);
}

export async function moveMediaToTrash(id: string): Promise<void> {
  const db = await getDb();
  const item = await db.get('downloads', id);
  if (!item) return;
  const tx = db.transaction(['downloads', 'trash'], 'readwrite');
  await tx.objectStore('trash').put({ id: item.id, item, deletedAt: Date.now() });
  await tx.objectStore('downloads').delete(id);
  await tx.done;
}

export async function getAllTrash(): Promise<TrashItem[]> {
  const db = await getDb();
  const items = await db.getAll('trash');
  return items.sort((a, b) => b.deletedAt - a.deletedAt);
}

export async function restoreFromTrash(id: string): Promise<LocalMediaItem | null> {
  const db = await getDb();
  const entry = await db.get('trash', id);
  if (!entry) return null;
  const tx = db.transaction(['downloads', 'trash'], 'readwrite');
  await tx.objectStore('downloads').put(entry.item);
  await tx.objectStore('trash').delete(id);
  await tx.done;
  return entry.item;
}

export async function permanentlyDeleteTrashItem(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('trash', id);
}

export async function emptyTrash(): Promise<void> {
  const db = await getDb();
  await db.clear('trash');
}

export async function clearAllDownloads(): Promise<void> {
  const db = await getDb();
  await db.clear('downloads');
}

// --- Vault ---
export async function getVaultItems(): Promise<VaultItem[]> {
  const db = await getDb();
  const items = await db.getAll('vault');
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function addVaultItem(item: VaultItem): Promise<void> {
  const db = await getDb();
  await db.put('vault', item);
}

export async function deleteVaultItem(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('vault', id);
}

export async function moveDownloadToVault(id: string): Promise<VaultItem | null> {
  const db = await getDb();
  const item = await db.get('downloads', id);
  if (!item || !item.blob) return null;
  const vaultItem: VaultItem = {
    id: item.id,
    title: item.title,
    mimeType: item.mimeType,
    kind: item.kind,
    sizeBytes: item.sizeBytes,
    durationSec: item.durationSec,
    thumbnailUrl: item.thumbnailUrl,
    createdAt: Date.now(),
    blob: item.blob,
  };
  const tx = db.transaction(['downloads', 'vault'], 'readwrite');
  await tx.objectStore('vault').put(vaultItem);
  await tx.objectStore('downloads').delete(id);
  await tx.done;
  return vaultItem;
}

// --- Playlists ---
export async function getPlaylists(): Promise<PlaylistItem[]> {
  const db = await getDb();
  const lists = await db.getAll('playlists');
  return lists.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function savePlaylist(playlist: PlaylistItem): Promise<void> {
  const db = await getDb();
  await db.put('playlists', playlist);
}

export async function deletePlaylist(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('playlists', id);
}

// --- KV Store (Settings, Search History, Vault PIN Hash) ---
export async function getLocalSettings(): Promise<UserSettings> {
  const db = await getDb();
  const saved = (await db.get('kv', 'user_settings')) as Partial<UserSettings> | undefined;
  return { ...DEFAULT_SETTINGS, ...(saved || {}) };
}

export async function saveLocalSettings(settings: UserSettings): Promise<void> {
  const db = await getDb();
  await db.put('kv', settings, 'user_settings');
}

export async function getSearchHistory(): Promise<string[]> {
  const db = await getDb();
  const hist = (await db.get('kv', 'search_history')) as string[] | undefined;
  return Array.isArray(hist) ? hist : [];
}

export async function addSearchHistoryEntry(entry: string): Promise<string[]> {
  const clean = entry.trim();
  if (!clean) return getSearchHistory();
  const existing = await getSearchHistory();
  const updated = [clean, ...existing.filter((x) => x !== clean)].slice(0, 15);
  const db = await getDb();
  await db.put('kv', updated, 'search_history');
  return updated;
}

export async function clearSearchHistory(): Promise<void> {
  const db = await getDb();
  await db.put('kv', [], 'search_history');
}

export async function getVaultPinHash(): Promise<string | null> {
  const db = await getDb();
  const val = await db.get('kv', 'vault_pin_hash');
  return typeof val === 'string' ? val : null;
}

export async function setVaultPinHash(hash: string): Promise<void> {
  const db = await getDb();
  await db.put('kv', hash, 'vault_pin_hash');
}
