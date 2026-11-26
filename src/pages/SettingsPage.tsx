import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ChevronRight,
  Download,
  FileWarning,
  FolderArchive,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Lock,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  RotateCcw,
  Share2,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { PWAInstallButton } from '../components/PWAInstallButton';
import {
  getApiBaseUrl,
  isNativeCapacitorApp,
  resolveApiUrl,
  setCustomApiBaseUrl,
} from '../config/apiBase';
import { getAndroidArtifacts, type AndroidArtifactsResponse } from '../services/apiClient';
import {
  addVaultItem,
  deleteVaultItem,
  getVaultItems,
  getVaultPinHash,
  setVaultPinHash,
} from '../services/indexedDb';
import { useSettings } from '../settings/SettingsContext';
import type {
  AudioQualityPref,
  LocalMediaItem,
  TrashItem,
  VaultItem,
  VideoQualityPref,
} from '../types/media';
import { formatBytes, hashPin } from '../utils/formatters';

interface SettingsPageProps {
  library: LocalMediaItem[];
  trash: TrashItem[];
  onRestoreTrash: (id: string) => Promise<void>;
  onDeleteTrashForever: (id: string) => Promise<void>;
  onEmptyTrash: () => Promise<void>;
  onClearHistory: () => Promise<void>;
  onOpenShareSimulator: () => void;
  onPlayLocalItem: (item: LocalMediaItem) => void;
}

type ActivePanel =
  | null
  | 'download_prefs'
  | 'theme'
  | 'language'
  | 'trash'
  | 'whatsapp'
  | 'vault'
  | 'storage'
  | 'large_files'
  | 'duplicates'
  | 'privacy'
  | 'terms'
  | 'android_guide'
  | 'delete_account';

export const SettingsPage: React.FC<SettingsPageProps> = ({
  library,
  trash,
  onRestoreTrash,
  onDeleteTrashForever,
  onEmptyTrash,
  onClearHistory,
  onOpenShareSimulator,
  onPlayLocalItem,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isAdmin, signInGoogle, logout, deleteAccount } = useAuth();
  const { settings, updateSettings } = useSettings();

  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [storageEstimate, setStorageEstimate] = useState<{
    usage: number;
    quota: number;
  } | null>(null);

  // Vault state
  const [vaultHasPin, setVaultHasPin] = useState<boolean>(false);
  const [vaultUnlocked, setVaultUnlocked] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const vaultFileRef = useRef<HTMLInputElement | null>(null);

  // WhatsApp Status Saver browser picker state
  const statusFileRef = useRef<HTMLInputElement | null>(null);
  const [statusPreviews, setStatusPreviews] = useState<
    Array<{ id: string; name: string; type: string; url: string; size: number; fav: boolean }>
  >([]);

  const [authStatusMsg, setAuthStatusMsg] = useState<string | null>(null);
  const [androidBuilds, setAndroidBuilds] = useState<AndroidArtifactsResponse | null>(null);
  const [androidBuildsLoading, setAndroidBuildsLoading] = useState(false);
  const [customServerUrl, setCustomServerUrl] = useState(() => getApiBaseUrl());
  const [serverSavedMsg, setServerSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const toolParam = searchParams.get('tool');
    if (toolParam === 'whatsapp') setActivePanel('whatsapp');
    if (toolParam === 'vault') setActivePanel('vault');
  }, [searchParams]);

  useEffect(() => {
    if (navigator.storage?.estimate) {
      void navigator.storage.estimate().then((est) => {
        setStorageEstimate({
          usage: est.usage || 0,
          quota: est.quota || 0,
        });
      });
    }
    void getVaultPinHash().then((h) => setVaultHasPin(Boolean(h)));
  }, []);

  useEffect(() => {
    if (activePanel !== 'android_guide') return;
    setAndroidBuildsLoading(true);
    void getAndroidArtifacts()
      .then((data) => setAndroidBuilds(data))
      .catch(() => setAndroidBuilds(null))
      .finally(() => setAndroidBuildsLoading(false));
  }, [activePanel]);

  const totalLibraryBytes = useMemo(
    () => library.reduce((acc, item) => acc + item.sizeBytes, 0),
    [library]
  );
  const totalTrashBytes = useMemo(
    () => trash.reduce((acc, t) => acc + t.item.sizeBytes, 0),
    [trash]
  );
  const videoBytes = useMemo(
    () => library.filter((i) => i.kind === 'video').reduce((acc, i) => acc + i.sizeBytes, 0),
    [library]
  );
  const audioBytes = useMemo(
    () => library.filter((i) => i.kind === 'audio').reduce((acc, i) => acc + i.sizeBytes, 0),
    [library]
  );

  const largeFiles = useMemo(
    () => [...library].filter((i) => i.sizeBytes >= 200 * 1024).sort((a, b) => b.sizeBytes - a.sizeBytes),
    [library]
  );

  const duplicateGroups = useMemo(() => {
    const map = new Map<string, LocalMediaItem[]>();
    for (const item of library) {
      const key = `${item.sourceUrl}::${item.quality}`;
      const list = map.get(key) || [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.values()).filter((g) => g.length > 1);
  }, [library]);

  const handleNotificationsToggle = async () => {
    if (!settings.notificationsEnabled && typeof Notification !== 'undefined') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setAuthStatusMsg('Browser notifications were denied in site settings.');
        return;
      }
    }
    await updateSettings({ notificationsEnabled: !settings.notificationsEnabled });
  };

  const handleVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVaultError(null);
    if (!/^\d{4,6}$/.test(pinInput)) {
      setVaultError('Enter a 4 to 6 digit numeric PIN.');
      return;
    }

    const hashed = await hashPin(pinInput);
    if (!vaultHasPin) {
      await setVaultPinHash(hashed);
      setVaultHasPin(true);
      setVaultUnlocked(true);
      setPinInput('');
      setVaultItems(await getVaultItems());
    } else {
      const stored = await getVaultPinHash();
      if (stored === hashed) {
        setVaultUnlocked(true);
        setPinInput('');
        setVaultItems(await getVaultItems());
      } else {
        setVaultError('Incorrect PIN.');
      }
    }
  };

  const handleChangeVaultPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(newPinInput)) {
      setVaultError('New PIN must be 4 to 6 digits.');
      return;
    }
    await setVaultPinHash(await hashPin(newPinInput));
    setNewPinInput('');
    setVaultError('PIN updated.');
  };

  const handleImportToVault = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      const kind: VaultItem['kind'] = file.type.startsWith('audio/')
        ? 'audio'
        : file.type.startsWith('image/')
          ? 'image'
          : 'video';
      await addVaultItem({
        id: `vault_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: file.name,
        mimeType: file.type || 'application/octet-stream',
        kind,
        sizeBytes: file.size,
        durationSec: 0,
        createdAt: Date.now(),
        blob: file,
      });
    }
    setVaultItems(await getVaultItems());
  };

  const handleStatusFilesPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const mapped = files.map((file) => ({
      id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      type: file.type,
      url: URL.createObjectURL(file),
      size: file.size,
      fav: false,
    }));
    setStatusPreviews((prev) => [...mapped, ...prev]);
  };

  const rowClass =
    'w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-stone-100 dark:hover:bg-[#191919] transition-colors rounded-xl';

  return (
    <div className="px-4 py-5 max-w-3xl mx-auto w-full space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display">Settings</h1>
        <PWAInstallButton compact />
      </div>

      {/* Account & Sync Card */}
      <section className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-4 space-y-3">
        {user ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-[#292929]"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#FFD21F]/20 text-[#FFD21F] flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{user.displayName || 'Google User'}</p>
                <p className="text-xs text-stone-500 dark:text-[#999999] truncate">
                  {user.email} · Synced with Firestore
                </p>
              </div>
            </div>
            <button
              onClick={() => void logout()}
              className="min-h-[40px] px-3.5 rounded-xl border border-stone-300 dark:border-[#292929] text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Guest Mode Active</p>
              <p className="text-xs text-stone-500 dark:text-[#999999]">
                Sign in with Google to sync your download history and settings across devices.
              </p>
            </div>
            <button
              onClick={() =>
                void signInGoogle().catch((e) =>
                  setAuthStatusMsg(e instanceof Error ? e.message : 'Sign-in canceled.')
                )
              }
              className="min-h-[42px] px-4 rounded-xl bg-[#FFD21F] text-[#121212] text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0"
            >
              <LogIn className="w-4 h-4" />
              Google Sign-In
            </button>
          </div>
        )}

        {authStatusMsg && (
          <p className="text-xs text-[#B45309] dark:text-[#FFD21F]">{authStatusMsg}</p>
        )}
      </section>

      {/* GENERAL (Screenshot 2) */}
      <section className="space-y-1">
        <h2 className="px-4 text-xs font-semibold text-stone-500 dark:text-[#999999]">
          General
        </h2>
        <div className="rounded-2xl bg-white dark:bg-[#181818] border border-stone-200 dark:border-[#292929] divide-y divide-stone-200 dark:divide-[#292929]/70">
          <button onClick={() => setActivePanel('download_prefs')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <Download className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <div>
                <p className="text-sm font-medium">Download settings</p>
                <p className="text-xs text-stone-500 dark:text-[#999999]">
                  {settings.defaultVideoQuality} · {settings.maxConcurrentDownloads} concurrent ·{' '}
                  {settings.wifiOnly ? 'Wi-Fi only' : 'All networks'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400" />
          </button>

          <button onClick={() => void handleNotificationsToggle()} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <Bell className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <div>
                <p className="text-sm font-medium">Notification settings</p>
                <p className="text-xs text-stone-500 dark:text-[#999999]">
                  {settings.notificationsEnabled
                    ? 'Download completion alerts enabled'
                    : 'Alerts disabled'}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-[#FFD21F]">
              {settings.notificationsEnabled ? 'On' : 'Off'}
            </span>
          </button>

          <button onClick={() => setActivePanel('theme')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <Moon className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <div>
                <p className="text-sm font-medium">Theme</p>
                <p className="text-xs text-stone-500 dark:text-[#999999] capitalize">
                  {settings.theme} mode
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400" />
          </button>

          <button onClick={() => setActivePanel('language')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <FolderOpen className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <div>
                <p className="text-sm font-medium">Language & Storage Location</p>
                <p className="text-xs text-stone-500 dark:text-[#999999]">
                  {settings.language.toUpperCase()} · {settings.storageFolderLabel}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400" />
          </button>
        </div>
      </section>

      {/* DOWNLOAD TOOLS (Screenshot 2) */}
      <section className="space-y-1">
        <h2 className="px-4 text-xs font-semibold text-stone-500 dark:text-[#999999]">
          Download tools
        </h2>
        <div className="rounded-2xl bg-white dark:bg-[#181818] border border-stone-200 dark:border-[#292929] divide-y divide-stone-200 dark:divide-[#292929]/70">
          <button onClick={() => setActivePanel('trash')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <RotateCcw className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <div>
                <p className="text-sm font-medium">Recover deleted files</p>
                <p className="text-xs text-stone-500 dark:text-[#999999]">
                  App-managed recoverable trash ({trash.length} items)
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400" />
          </button>

          <button onClick={() => setActivePanel('whatsapp')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <MessageCircle className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <div>
                <p className="text-sm font-medium">WhatsApp status saver</p>
                <p className="text-xs text-stone-500 dark:text-[#999999]">
                  Preview & save accessible status photos and videos
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400" />
          </button>

          <button onClick={() => setActivePanel('vault')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <Lock className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <div>
                <p className="text-sm font-medium">Private Vault</p>
                <p className="text-xs text-stone-500 dark:text-[#999999]">
                  PIN-locked app-managed media folder
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400" />
          </button>

          <button onClick={onOpenShareSimulator} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <Share2 className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <div>
                <p className="text-sm font-medium">Share Intent & Auto-Download</p>
                <p className="text-xs text-stone-500 dark:text-[#999999]">
                  Test PWA Share Target & copy Kotlin integration
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400" />
          </button>
        </div>
      </section>

      {/* PHONE CLEAN / APP STORAGE ANALYZER (Screenshot 2, strictly honest) */}
      <section className="space-y-1">
        <h2 className="px-4 text-xs font-semibold text-stone-500 dark:text-[#999999]">
          App storage & clean
        </h2>
        <div className="rounded-2xl bg-white dark:bg-[#181818] border border-stone-200 dark:border-[#292929] divide-y divide-stone-200 dark:divide-[#292929]/70">
          <button onClick={() => setActivePanel('storage')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <HardDrive className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <div>
                <p className="text-sm font-medium">Storage analyzer</p>
                <p className="text-xs text-stone-500 dark:text-[#999999]">
                  App-managed media & browser storage breakdown
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#FFD21F] text-[#121212] text-xs font-bold font-mono-nums">
              {formatBytes(totalLibraryBytes + totalTrashBytes)}
            </span>
          </button>

          <button onClick={() => setActivePanel('large_files')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <FolderArchive className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <p className="text-sm font-medium">Large files finder</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono-nums text-stone-500 dark:text-[#999999]">
                {largeFiles.length} files
              </span>
              <ChevronRight className="w-4 h-4 text-stone-400" />
            </div>
          </button>

          <button onClick={() => setActivePanel('duplicates')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <FileWarning className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <p className="text-sm font-medium">Duplicate files finder</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono-nums text-stone-500 dark:text-[#999999]">
                {duplicateGroups.length} groups
              </span>
              <ChevronRight className="w-4 h-4 text-stone-400" />
            </div>
          </button>

          <button onClick={() => setActivePanel('trash')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <Trash2 className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <p className="text-sm font-medium">Trash management</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono-nums text-stone-500 dark:text-[#999999]">
                {formatBytes(totalTrashBytes)}
              </span>
              <ChevronRight className="w-4 h-4 text-stone-400" />
            </div>
          </button>

          <button onClick={() => setActivePanel('storage')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <ImageIcon className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <p className="text-sm font-medium">Videos & audio analysis</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono-nums text-stone-500 dark:text-[#999999]">
                {library.length} items
              </span>
              <ChevronRight className="w-4 h-4 text-stone-400" />
            </div>
          </button>
        </div>
      </section>

      {/* ADDITIONAL, LEGAL, ANDROID & ADMIN */}
      <section className="space-y-1">
        <h2 className="px-4 text-xs font-semibold text-stone-500 dark:text-[#999999]">
          About, legal & Android release
        </h2>
        <div className="rounded-2xl bg-white dark:bg-[#181818] border border-stone-200 dark:border-[#292929] divide-y divide-stone-200 dark:divide-[#292929]/70">
          <button onClick={() => setActivePanel('android_guide')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <Smartphone className="w-5 h-5 text-[#FFD21F]" />
              <div>
                <p className="text-sm font-medium">Android APK & Play Store Bundle (AAB)</p>
                <p className="text-xs text-stone-500 dark:text-[#999999]">
                  com.flashdown.app · v1.0.0 · Download APK & .aab package
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400" />
          </button>

          <button onClick={() => setActivePanel('privacy')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <Shield className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <p className="text-sm font-medium">Privacy Policy & Data Safety</p>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400" />
          </button>

          <button onClick={() => setActivePanel('terms')} className={rowClass}>
            <div className="flex items-center gap-3.5">
              <Shield className="w-5 h-5 text-stone-500 dark:text-[#999999]" />
              <p className="text-sm font-medium">Terms of Service & Copyright Contact</p>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400" />
          </button>

          {isAdmin && (
            <button onClick={() => navigate('/admin')} className={rowClass}>
              <div className="flex items-center gap-3.5">
                <ShieldCheck className="w-5 h-5 text-[#FFD21F]" />
                <p className="text-sm font-medium">Admin Operations Console</p>
              </div>
              <ChevronRight className="w-4 h-4 text-stone-400" />
            </button>
          )}

          {user && (
            <button onClick={() => setActivePanel('delete_account')} className={rowClass}>
              <div className="flex items-center gap-3.5 text-red-500">
                <UserX className="w-5 h-5" />
                <p className="text-sm font-medium">Delete Account & Cloud Data</p>
              </div>
              <ChevronRight className="w-4 h-4 text-red-400" />
            </button>
          )}
        </div>
        <p className="px-4 pt-2 text-xs text-stone-500 dark:text-[#999999]">
          FlashDown Web & PWA v1.0.0 · Support: support@flashdown.app
        </p>
      </section>

      {/* ACTIVE PANEL MODAL */}
      {activePanel && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#181818] border-t sm:border border-stone-200 dark:border-[#292929] max-h-[88vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-200 dark:border-[#292929]">
              <h3 className="text-sm font-bold capitalize">
                {activePanel.replace(/_/g, ' ')}
              </h3>
              <button
                onClick={() => setActivePanel(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-stone-500 dark:text-[#999999]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {activePanel === 'download_prefs' && (
                <div className="space-y-4">
                  <label className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Download over Wi-Fi only</p>
                      <p className="text-stone-500 dark:text-[#999999]">
                        Pause automatic downloads when on cellular data
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.wifiOnly}
                      onChange={(e) => void updateSettings({ wifiOnly: e.target.checked })}
                      className="w-5 h-5 accent-[#FFD21F]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Auto-detect copied links</p>
                      <p className="text-stone-500 dark:text-[#999999]">
                        Offer one-tap inspect when returning with a copied URL
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.autoDetectClipboard}
                      onChange={(e) =>
                        void updateSettings({ autoDetectClipboard: e.target.checked })
                      }
                      className="w-5 h-5 accent-[#FFD21F]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Auto-download shared links</p>
                      <p className="text-stone-500 dark:text-[#999999]">
                        Immediately start permitted downloads received via Share sheet
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.autoDownloadSharedLinks}
                      onChange={(e) =>
                        void updateSettings({ autoDownloadSharedLinks: e.target.checked })
                      }
                      className="w-5 h-5 accent-[#FFD21F]"
                    />
                  </label>

                  <div className="space-y-1.5">
                    <label className="block font-medium">Simultaneous download limit</label>
                    <input
                      type="range"
                      min={1}
                      max={6}
                      value={settings.maxConcurrentDownloads}
                      onChange={(e) =>
                        void updateSettings({ maxConcurrentDownloads: Number(e.target.value) })
                      }
                      className="w-full accent-[#FFD21F]"
                    />
                    <p className="font-mono-nums text-stone-500 dark:text-[#999999]">
                      Max {settings.maxConcurrentDownloads} parallel streams
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium mb-1">Default video quality</label>
                      <select
                        value={settings.defaultVideoQuality}
                        onChange={(e) =>
                          void updateSettings({
                            defaultVideoQuality: e.target.value as VideoQualityPref,
                          })
                        }
                        className="w-full rounded-xl bg-stone-100 dark:bg-[#121212] border border-stone-300 dark:border-[#292929] p-2.5"
                      >
                        {(['144p', '240p', '360p', '480p', '720p', '1080p', '1440p', '2160p'] as const).map(
                          (q) => (
                            <option key={q} value={q}>
                              {q}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Default audio quality</label>
                      <select
                        value={settings.defaultAudioQuality}
                        onChange={(e) =>
                          void updateSettings({
                            defaultAudioQuality: e.target.value as AudioQualityPref,
                          })
                        }
                        className="w-full rounded-xl bg-stone-100 dark:bg-[#121212] border border-stone-300 dark:border-[#292929] p-2.5"
                      >
                        {(['128kbps', '192kbps', '320kbps', 'lossless'] as const).map((q) => (
                          <option key={q} value={q}>
                            {q}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      void onClearHistory();
                      setActivePanel(null);
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-red-500/40 text-red-500 font-semibold"
                  >
                    Clear All Download History
                  </button>
                </div>
              )}

              {activePanel === 'theme' && (
                <div className="space-y-2">
                  {(['dark', 'light', 'system'] as const).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => void updateSettings({ theme: mode })}
                      className={`w-full min-h-[46px] px-4 rounded-xl border flex items-center justify-between capitalize font-medium ${
                        settings.theme === mode
                          ? 'border-[#FFD21F] bg-[#FFD21F]/15'
                          : 'border-stone-200 dark:border-[#292929]'
                      }`}
                    >
                      <span>{mode} theme</span>
                      {settings.theme === mode && (
                        <span className="text-[#FFD21F] font-bold">Active</span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {activePanel === 'language' && (
                <div className="space-y-2">
                  {(
                    [
                      ['en', 'English'],
                      ['bn', 'বাংলা (Bengali)'],
                      ['es', 'Español'],
                      ['hi', 'हिन्दी'],
                    ] as const
                  ).map(([code, name]) => (
                    <button
                      key={code}
                      onClick={() => void updateSettings({ language: code })}
                      className={`w-full min-h-[46px] px-4 rounded-xl border flex items-center justify-between font-medium ${
                        settings.language === code
                          ? 'border-[#FFD21F] bg-[#FFD21F]/15'
                          : 'border-stone-200 dark:border-[#292929]'
                      }`}
                    >
                      <span>{name}</span>
                      {settings.language === code && (
                        <span className="text-[#FFD21F] font-bold">Selected</span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {activePanel === 'trash' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-stone-500 dark:text-[#999999]">
                      Recoverable items stored inside FlashDown’s app trash.
                    </p>
                    {trash.length > 0 && (
                      <button
                        onClick={() => void onEmptyTrash()}
                        className="text-red-500 font-semibold"
                      >
                        Empty Trash
                      </button>
                    )}
                  </div>
                  {trash.length === 0 ? (
                    <p className="py-6 text-center text-stone-500">Trash is empty.</p>
                  ) : (
                    trash.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-stone-200 dark:border-[#292929] p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{entry.item.title}</p>
                          <p className="text-stone-500 font-mono-nums">
                            {formatBytes(entry.item.sizeBytes)}
                          </p>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <button
                            onClick={() => void onRestoreTrash(entry.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#FFD21F] text-[#121212] font-semibold"
                          >
                            Restore
                          </button>
                          <button
                            onClick={() => void onDeleteTrashForever(entry.id)}
                            className="px-2.5 py-1.5 rounded-lg border border-red-500/40 text-red-500"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activePanel === 'whatsapp' && (
                <div className="space-y-4">
                  <p className="text-stone-600 dark:text-[#CCCCCC] leading-relaxed">
                    On native Android, FlashDown uses the Storage Access Framework (`ACTION_OPEN_DOCUMENT_TREE`) so you explicitly grant read access to your accessible WhatsApp `.Statuses` directory. In a browser, pick accessible local status images or videos below to preview and save them.
                  </p>
                  <input
                    ref={statusFileRef}
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    onChange={handleStatusFilesPick}
                    className="hidden"
                  />
                  <button
                    onClick={() => statusFileRef.current?.click()}
                    className="w-full min-h-[44px] rounded-xl bg-[#FFD21F] text-[#121212] font-bold"
                  >
                    Select Accessible Status Media
                  </button>
                  {statusPreviews.length > 0 && (
                    <div className="grid grid-cols-2 gap-2.5">
                      {statusPreviews.map((st) => (
                        <div
                          key={st.id}
                          className="rounded-xl border border-stone-200 dark:border-[#292929] overflow-hidden bg-black/20"
                        >
                          {st.type.startsWith('video/') ? (
                            <video src={st.url} controls className="w-full aspect-square object-cover" />
                          ) : (
                            <img src={st.url} alt={st.name} className="w-full aspect-square object-cover" />
                          )}
                          <div className="p-2 flex items-center justify-between gap-1">
                            <span className="truncate">{st.name}</span>
                            <a
                              href={st.url}
                              download={st.name}
                              className="text-[#FFD21F] font-semibold shrink-0"
                            >
                              Save
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activePanel === 'vault' && (
                <div className="space-y-4">
                  <p className="text-[11px] text-stone-500 dark:text-[#999999] leading-relaxed">
                    Browser Vault stores imported files inside IndexedDB protected by a SHA-256 PIN lock. Note: browser storage provides app-level privacy, whereas the native Android build uses hardware-backed Android Keystore encryption.
                  </p>

                  {!vaultUnlocked ? (
                    <form onSubmit={handleVaultSubmit} className="space-y-3">
                      <label className="block font-semibold">
                        {vaultHasPin ? 'Enter Vault PIN' : 'Create a 4–6 digit Vault PIN'}
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value)}
                        placeholder="••••"
                        className="w-full min-h-[44px] rounded-xl bg-stone-100 dark:bg-[#121212] border border-stone-300 dark:border-[#292929] px-4 text-center text-lg tracking-widest"
                      />
                      {vaultError && <p className="text-red-500">{vaultError}</p>}
                      <button
                        type="submit"
                        className="w-full min-h-[44px] rounded-xl bg-[#FFD21F] text-[#121212] font-bold"
                      >
                        {vaultHasPin ? 'Unlock Vault' : 'Set PIN & Open Vault'}
                      </button>
                    </form>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-emerald-400">Vault Unlocked</span>
                        <button
                          onClick={() => setVaultUnlocked(false)}
                          className="text-xs text-[#FFD21F] font-semibold"
                        >
                          Lock Now
                        </button>
                      </div>

                      <input
                        ref={vaultFileRef}
                        type="file"
                        accept="video/*,audio/*,image/*"
                        multiple
                        onChange={(e) => void handleImportToVault(e)}
                        className="hidden"
                      />
                      <button
                        onClick={() => vaultFileRef.current?.click()}
                        className="w-full min-h-[42px] rounded-xl bg-[#FFD21F] text-[#121212] font-bold"
                      >
                        Import Local Media into Vault
                      </button>

                      {vaultItems.length === 0 ? (
                        <p className="text-center text-stone-500 py-4">Vault is empty.</p>
                      ) : (
                        <div className="space-y-2">
                          {vaultItems.map((vi) => (
                            <div
                              key={vi.id}
                              className="rounded-xl border border-stone-200 dark:border-[#292929] p-3 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold truncate">{vi.title}</p>
                                <p className="text-stone-500 font-mono-nums">
                                  {vi.kind} · {formatBytes(vi.sizeBytes)}
                                </p>
                              </div>
                              <div className="flex gap-2 shrink-0">
                                {(vi.kind === 'video' || vi.kind === 'audio') && (
                                  <button
                                    onClick={() =>
                                      onPlayLocalItem({
                                        id: vi.id,
                                        title: vi.title,
                                        sourceUrl: '',
                                        platform: 'direct',
                                        platformName: 'Private Vault',
                                        format: vi.kind.toUpperCase(),
                                        quality: 'Vault',
                                        mimeType: vi.mimeType,
                                        kind: vi.kind === 'audio' ? 'audio' : 'video',
                                        sizeBytes: vi.sizeBytes,
                                        durationSec: vi.durationSec,
                                        isFavorite: false,
                                        createdAt: vi.createdAt,
                                        blob: vi.blob,
                                      })
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-[#FFD21F] text-[#121212] font-semibold"
                                  >
                                    Play
                                  </button>
                                )}
                                <button
                                  onClick={async () => {
                                    await deleteVaultItem(vi.id);
                                    setVaultItems(await getVaultItems());
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-red-500/40 text-red-500"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => void handleChangeVaultPin(e)}
                        className="pt-3 border-t border-stone-200 dark:border-[#292929] flex gap-2"
                      >
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          value={newPinInput}
                          onChange={(e) => setNewPinInput(e.target.value)}
                          placeholder="New 4-6 digit PIN"
                          className="flex-1 rounded-xl bg-stone-100 dark:bg-[#121212] border border-stone-300 dark:border-[#292929] px-3 py-2"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl border border-[#FFD21F] text-[#FFD21F] font-semibold"
                        >
                          Change PIN
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {activePanel === 'storage' && (
                <div className="space-y-3">
                  <p className="text-stone-500 dark:text-[#999999]">
                    App-managed IndexedDB storage breakdown (browsers cannot access files outside the app’s sandbox).
                  </p>
                  <div className="rounded-xl border border-stone-200 dark:border-[#292929] p-3.5 space-y-2 font-mono-nums">
                    <div className="flex justify-between">
                      <span>Downloaded Videos</span>
                      <span>{formatBytes(videoBytes)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Downloaded Music</span>
                      <span>{formatBytes(audioBytes)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Recoverable Trash</span>
                      <span>{formatBytes(totalTrashBytes)}</span>
                    </div>
                    {storageEstimate && (
                      <div className="flex justify-between pt-2 border-t border-stone-200 dark:border-[#292929]">
                        <span>Browser Quota Used</span>
                        <span>
                          {formatBytes(storageEstimate.usage)} / {formatBytes(storageEstimate.quota)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activePanel === 'large_files' && (
                <div className="space-y-2">
                  {largeFiles.length === 0 ? (
                    <p className="text-stone-500 py-4 text-center">No large files found.</p>
                  ) : (
                    largeFiles.map((f) => (
                      <div
                        key={f.id}
                        className="rounded-xl border border-stone-200 dark:border-[#292929] p-3 flex justify-between"
                      >
                        <span className="truncate pr-3">{f.title}</span>
                        <span className="font-mono-nums text-[#FFD21F] shrink-0">
                          {formatBytes(f.sizeBytes)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activePanel === 'duplicates' && (
                <div className="space-y-2">
                  {duplicateGroups.length === 0 ? (
                    <p className="text-stone-500 py-4 text-center">No duplicate downloads detected.</p>
                  ) : (
                    duplicateGroups.map((group, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-stone-200 dark:border-[#292929] p-3 space-y-1"
                      >
                        <p className="font-semibold">{group[0].title}</p>
                        <p className="text-stone-500 font-mono-nums">
                          {group.length} copies · {formatBytes(group[0].sizeBytes)} each
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activePanel === 'android_guide' && (
                <div className="space-y-4 text-stone-600 dark:text-[#CCCCCC] leading-relaxed">
                  <div className="rounded-xl border border-stone-200 dark:border-[#292929] p-3.5 space-y-1.5 bg-stone-50 dark:bg-[#121212]">
                    <p className="font-semibold text-stone-900 dark:text-white">
                      FlashDown Android Package (`com.flashdown.app`)
                    </p>
                    <p className="text-[11px] font-mono-nums text-stone-500 dark:text-[#999999]">
                      Version {androidBuilds?.versionName || '1.0.0'} (Code {androidBuilds?.versionCode || 1}) · Min SDK {androidBuilds?.minSdk || 24} · Target SDK {androidBuilds?.targetSdk || 35}
                    </p>
                  </div>

                  {androidBuildsLoading ? (
                    <p className="text-center py-3 text-stone-500">Checking compiled Android packages…</p>
                  ) : androidBuilds ? (
                    <div className="space-y-2.5">
                      {androidBuilds.artifacts.map((art) => (
                        <div
                          key={art.filename}
                          className="rounded-xl border border-stone-200 dark:border-[#292929] p-3.5 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-stone-900 dark:text-white">
                                {art.label}
                              </p>
                              <p className="text-[11px] text-stone-500 dark:text-[#999999]">
                                {art.description}
                              </p>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-[#FFD21F]/15 text-[#FFD21F] font-mono-nums text-[10px] font-bold shrink-0">
                              {art.format}
                            </span>
                          </div>

                          {art.available ? (
                            <>
                              <div className="text-[11px] font-mono-nums text-stone-500 dark:text-[#999999] space-y-0.5">
                                <p>File: {art.filename} · {formatBytes(art.sizeBytes)}</p>
                                {art.sha256 && (
                                  <p className="truncate">SHA-256: {art.sha256}</p>
                                )}
                              </div>
                              <a
                                href={resolveApiUrl(art.downloadUrl)}
                                download={art.filename}
                                className="w-full min-h-[40px] rounded-xl bg-[#FFD21F] text-[#121212] font-bold inline-flex items-center justify-center gap-2"
                              >
                                <Download className="w-4 h-4" />
                                Download {art.format} ({formatBytes(art.sizeBytes)})
                              </a>
                            </>
                          ) : (
                            <p className="text-[11px] text-amber-400">
                              Build artifact pending compilation.
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-stone-500">
                      Unable to load Android release packages from server.
                    </p>
                  )}

                  {isNativeCapacitorApp() && (
                    <div className="rounded-xl border border-stone-200 dark:border-[#292929] p-3.5 space-y-2">
                      <p className="font-semibold text-stone-900 dark:text-white">
                        Backend API Endpoint (Android App Mode)
                      </p>
                      <input
                        type="url"
                        value={customServerUrl}
                        onChange={(e) => setCustomServerUrl(e.target.value)}
                        placeholder="https://your-flashdown-server.run.app"
                        className="w-full rounded-xl bg-stone-100 dark:bg-[#121212] border border-stone-300 dark:border-[#292929] px-3 py-2 text-xs"
                      />
                      <button
                        onClick={() => {
                          setCustomApiBaseUrl(customServerUrl);
                          setServerSavedMsg('Backend URL saved.');
                        }}
                        className="w-full min-h-[38px] rounded-xl border border-[#FFD21F] text-[#FFD21F] font-semibold"
                      >
                        Save Backend URL
                      </button>
                      {serverSavedMsg && (
                        <p className="text-[11px] text-emerald-400">{serverSavedMsg}</p>
                      )}
                    </div>
                  )}

                  <ul className="list-disc list-inside space-y-1 text-[11px] text-stone-500 dark:text-[#999999]">
                    <li>Share Sheet: `ACTION_SEND` (`text/plain`) intent filter routes shared links straight to `/share-target`.</li>
                    <li>Play Store Format: Signed `.aab` targets Android 15 (API 35) with R8 minification & adaptive launcher icons.</li>
                    <li>Compliance: HTTPS-only traffic (`usesCleartextTraffic=false`), no DRM bypass, transparent Data Safety disclosure.</li>
                  </ul>
                </div>
              )}

              {activePanel === 'privacy' && (
                <div className="space-y-2.5 text-stone-600 dark:text-[#CCCCCC] leading-relaxed">
                  <p className="font-semibold text-stone-900 dark:text-white">FlashDown Privacy Policy</p>
                  <p>
                    Guest mode stores your downloads, playlists, and Private Vault strictly in your browser’s IndexedDB. When you sign in with Google, only your profile settings and download metadata (title, URL, format, size) are synced privately to your Firestore account.
                  </p>
                  <p>
                    You may delete your account and all synced Firestore records at any time from Settings.
                  </p>
                </div>
              )}

              {activePanel === 'terms' && (
                <div className="space-y-2.5 text-stone-600 dark:text-[#CCCCCC] leading-relaxed">
                  <p className="font-semibold text-stone-900 dark:text-white">
                    Terms of Service & Copyright Compliance
                  </p>
                  <p>
                    FlashDown may only be used to download user-owned content, Creative Commons / public domain media, or streams explicitly authorized by the content owner and source platform API. FlashDown does not bypass DRM, paywalls, or platform technical protections.
                  </p>
                  <p>Copyright & DMCA Contact: dmca@flashdown.app</p>
                </div>
              )}

              {activePanel === 'delete_account' && (
                <div className="space-y-3">
                  <p className="text-red-400 font-semibold">
                    Permanently delete your FlashDown account and all synced Firestore history?
                  </p>
                  <p className="text-stone-500 dark:text-[#999999]">
                    This action removes your profile, download records, and playlists from Cloud Firestore.
                  </p>
                  <button
                    onClick={async () => {
                      await deleteAccount();
                      setActivePanel(null);
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-red-600 text-white font-bold"
                  >
                    Confirm Account Deletion
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
