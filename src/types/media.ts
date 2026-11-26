export type PlatformId =
  | 'youtube'
  | 'facebook'
  | 'instagram'
  | 'tiktok'
  | 'twitter'
  | 'soundcloud'
  | 'whatsapp'
  | 'pinterest'
  | 'kwai'
  | 'threads'
  | 'snapchat'
  | 'dailymotion'
  | 'direct';

export type PermissionStatus =
  | 'permitted'
  | 'official_view'
  | 'requires_credentials'
  | 'android_saf'
  | 'unsupported';

export interface MediaMetadata {
  title: string;
  author?: string;
  thumbnailUrl?: string;
  durationSec?: number;
  sourceUrl: string;
  officialWatchUrl: string;
  embedUrl?: string;
  platform: PlatformId;
  platformName: string;
}

export interface MediaFormat {
  id: string;
  label: string;
  format: 'MP4' | 'WebM' | 'MP3' | 'M4A' | 'AAC' | 'WAV' | 'OGG';
  quality: string;
  mimeType: string;
  sizeBytes?: number;
  resumable: boolean;
  downloadUrl: string;
  kind: 'video' | 'audio';
}

export interface DownloadPermission {
  allowed: boolean;
  status: PermissionStatus;
  reason: string;
  setupInstructions?: string;
  requiredEnvVars?: string[];
  officialActionLabel?: string;
}

export interface ProviderInspectResult {
  valid: boolean;
  platform: PlatformId;
  platformName: string;
  metadata?: MediaMetadata;
  formats: MediaFormat[];
  permission: DownloadPermission;
  error?: string;
}

export type DownloadStatus =
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'canceled';

export interface DownloadTask {
  id: string;
  title: string;
  sourceUrl: string;
  downloadUrl: string;
  platform: PlatformId;
  platformName: string;
  format: string;
  quality: string;
  mimeType: string;
  kind: 'video' | 'audio';
  totalBytes: number;
  downloadedBytes: number;
  progress: number; // 0..100
  speedBytesPerSec: number;
  etaSeconds: number | null;
  resumable: boolean;
  priority: number;
  status: DownloadStatus;
  errorMessage?: string;
  thumbnailUrl?: string;
  durationSec?: number;
  createdAt: number;
  updatedAt: number;
}

export interface LocalMediaItem {
  id: string;
  title: string;
  sourceUrl: string;
  platform: PlatformId;
  platformName: string;
  format: string;
  quality: string;
  mimeType: string;
  kind: 'video' | 'audio';
  sizeBytes: number;
  durationSec: number;
  thumbnailUrl?: string;
  isFavorite: boolean;
  lastPlayedAt?: number;
  createdAt: number;
  blob?: Blob;
}

export interface TrashItem {
  id: string;
  item: LocalMediaItem;
  deletedAt: number;
}

export interface VaultItem {
  id: string;
  title: string;
  mimeType: string;
  kind: 'video' | 'audio' | 'image';
  sizeBytes: number;
  durationSec: number;
  thumbnailUrl?: string;
  createdAt: number;
  blob: Blob;
}

export interface PlaylistItem {
  id: string;
  name: string;
  itemIds: string[];
  createdAt: number;
  updatedAt: number;
}

export type VideoQualityPref =
  | '144p'
  | '240p'
  | '360p'
  | '480p'
  | '720p'
  | '1080p'
  | '1440p'
  | '2160p';

export type AudioQualityPref = '128kbps' | '192kbps' | '320kbps' | 'lossless';

export interface UserSettings {
  wifiOnly: boolean;
  mobileDataWarning: boolean;
  maxConcurrentDownloads: number;
  defaultVideoQuality: VideoQualityPref;
  defaultAudioQuality: AudioQualityPref;
  autoDetectClipboard: boolean;
  autoDownloadSharedLinks: boolean;
  theme: 'dark' | 'light' | 'system';
  language: 'en' | 'bn' | 'es' | 'hi';
  notificationsEnabled: boolean;
  storageFolderLabel: string;
}

export interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channelTitle: string;
  publishedAt: string;
  thumbnailUrl: string;
  watchUrl: string;
  embedUrl: string;
}
