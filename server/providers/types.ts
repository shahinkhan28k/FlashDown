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

export interface DownloadStreamResult {
  stream: ReadableStream<Uint8Array> | NodeJS.ReadableStream;
  status: number;
  headers: Record<string, string>;
  contentLength?: number;
}

export interface IMediaProvider {
  readonly id: PlatformId;
  readonly name: string;
  readonly isConfigured: boolean;
  canHandle(url: string): boolean;
  validateUrl(url: string): { valid: boolean; reason?: string };
  getMetadata(url: string): Promise<MediaMetadata>;
  getAvailableFormats(url: string, metadata?: MediaMetadata): Promise<MediaFormat[]>;
  getDownloadPermission(url: string): Promise<DownloadPermission>;
  getDownloadStream(url: string, rangeHeader?: string): Promise<DownloadStreamResult | null>;
}
