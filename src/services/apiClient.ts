import { resolveApiUrl } from '../config/apiBase';
import type { ProviderInspectResult, YouTubeSearchItem } from '../types/media';

async function fetchWithRetry<T>(
  url: string,
  options: RequestInit = {},
  retries = 2
): Promise<T> {
  const resolvedUrl = resolveApiUrl(url);
  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const resp = await fetch(resolvedUrl, options);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error((data as { error?: string }).error || `Request failed (${resp.status})`);
      }
      return data as T;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      lastError = err instanceof Error ? err : new Error('Network request failed.');
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 300 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError || new Error('Request failed.');
}

export async function inspectMediaUrl(
  url: string,
  signal?: AbortSignal
): Promise<ProviderInspectResult> {
  return fetchWithRetry<ProviderInspectResult>('/api/media/inspect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
    signal,
  });
}

export async function searchYouTubeOfficial(
  query: string,
  signal?: AbortSignal
): Promise<{
  configured: boolean;
  items: YouTubeSearchItem[];
  setupMessage?: string;
}> {
  const params = new URLSearchParams({ q: query });
  return fetchWithRetry(`/api/youtube/search?${params.toString()}`, { signal }, 1);
}

export async function getApiHealth(): Promise<{
  status: string;
  timestamp: string;
  providers: Array<{ id: string; name: string; configured: boolean }>;
}> {
  return fetchWithRetry('/api/health', {}, 1);
}

export async function getAdminOverview(idToken: string) {
  return fetchWithRetry<{
    adminEmail: string;
    telemetry: {
      uptimeSeconds: number;
      activeSessions: number;
      totalInspections: number;
      totalStreams: number;
      totalBytesServed: number;
      platformBreakdown: Record<string, number>;
      recentErrors: Array<{
        id: string;
        timestamp: string;
        route: string;
        code: string;
        message: string;
      }>;
    };
    providers: Array<{ id: string; name: string; configured: boolean }>;
    config: {
      maintenanceMode: boolean;
      rateLimitPerMinute: number;
      maxFileSizeMb: number;
    };
  }>('/api/admin/overview', {
    headers: { Authorization: `Bearer ${idToken}` },
  }, 0);
}

export async function updateAdminConfig(
  idToken: string,
  payload: {
    maintenanceMode?: boolean;
    rateLimitPerMinute?: number;
    maxFileSizeMb?: number;
  }
) {
  return fetchWithRetry<{
    updatedBy: string;
    config: {
      maintenanceMode: boolean;
      rateLimitPerMinute: number;
      maxFileSizeMb: number;
    };
  }>('/api/admin/config', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  }, 0);
}

export interface AndroidArtifactMeta {
  filename: string;
  format: 'APK' | 'AAB';
  label: string;
  description: string;
  available: boolean;
  sizeBytes: number;
  sha256: string | null;
  downloadUrl: string;
}

export interface AndroidArtifactsResponse {
  packageId: string;
  appName: string;
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  artifacts: AndroidArtifactMeta[];
}

export async function getAndroidArtifacts(): Promise<AndroidArtifactsResponse> {
  return fetchWithRetry<AndroidArtifactsResponse>('/api/android/artifacts', {}, 1);
}

