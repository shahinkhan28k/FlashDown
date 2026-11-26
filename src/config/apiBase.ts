const STORAGE_KEY = 'flashdown_api_base_url';
const DEFAULT_REMOTE_API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  'https://ais-pre-jgknkkj6zrdakx7unylmg6-156055627403.asia-east1.run.app';

export function isNativeCapacitorApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
    .Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  if (!isNativeCapacitorApp()) return '';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && /^https:\/\/.+/i.test(saved.trim())) {
      return saved.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore storage read errors in restricted WebViews
  }
  return DEFAULT_REMOTE_API_BASE.replace(/\/+$/, '');
}

export function setCustomApiBaseUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned) {
    window.localStorage.removeItem(STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, cleaned);
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${normalizedPath}` : normalizedPath;
}
