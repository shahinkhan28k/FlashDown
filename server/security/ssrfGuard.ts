import dns from 'dns/promises';
import net from 'net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
]);

const ALLOWED_MEDIA_MIME_PREFIXES = ['video/', 'audio/'];
const ALLOWED_EXACT_MIMES = new Set([
  'application/octet-stream',
  'binary/octet-stream',
  'application/mp4',
  'application/ogg',
]);

export function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('::ffff:')) {
      const mappedV4 = normalized.slice('::ffff:'.length);
      if (net.isIPv4(mappedV4)) {
        return isPrivateOrReservedIp(mappedV4);
      }
    }
    // fc00::/7 unique local, fe80::/10 link-local, ff00::/8 multicast
    if (
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb') ||
      normalized.startsWith('ff')
    ) {
      return true;
    }
    return false;
  }

  return true;
}

export interface SsrfValidationResult {
  safe: boolean;
  parsedUrl?: URL;
  isInternalSample?: boolean;
  reason?: string;
}

export const BUILTIN_SAMPLE_PATHS = new Set([
  '/api/samples/tokyo-rain-720p.mp4',
  '/api/samples/tokyo-rain-480p.mp4',
  '/api/samples/midnight-session.mp3',
]);

export async function validateSafeRemoteUrl(rawUrl: string): Promise<SsrfValidationResult> {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) {
    return { safe: false, reason: 'URL is empty or exceeds maximum length.' };
  }

  if (BUILTIN_SAMPLE_PATHS.has(trimmed)) {
    return { safe: true, isInternalSample: true };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { safe: false, reason: 'Invalid URL format. Include http:// or https://.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { safe: false, reason: 'Only HTTP and HTTPS URLs are permitted.' };
  }

  if (parsed.username || parsed.password) {
    return { safe: false, reason: 'URLs containing embedded credentials are not permitted.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    return { safe: false, reason: 'Local or internal network addresses are blocked for security.' };
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      return { safe: false, reason: 'Private, loopback, or metadata IP addresses are blocked.' };
    }
    return { safe: true, parsedUrl: parsed };
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) {
      return { safe: false, reason: 'Hostname could not be resolved.' };
    }
    for (const record of records) {
      if (isPrivateOrReservedIp(record.address)) {
        return { safe: false, reason: 'Resolved host IP is private or restricted.' };
      }
    }
  } catch {
    return { safe: false, reason: 'Could not resolve destination hostname.' };
  }

  return { safe: true, parsedUrl: parsed };
}

export function isAllowedMediaMimeType(mimeType: string | null | undefined, urlPath?: string): boolean {
  if (!mimeType) {
    return false;
  }
  const clean = mimeType.split(';')[0].trim().toLowerCase();
  if (ALLOWED_MEDIA_MIME_PREFIXES.some((prefix) => clean.startsWith(prefix))) {
    return true;
  }
  if (ALLOWED_EXACT_MIMES.has(clean) && urlPath) {
    return /\.(mp4|webm|mov|m4v|mp3|m4a|aac|wav|ogg|opus)(\?|$)/i.test(urlPath);
  }
  return false;
}

export function sanitizeFilename(name: string, fallbackExt = 'mp4'): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9._\-\s]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 120)
    .replace(/^[_.-]+/, '');
  if (!cleaned) {
    return `flashdown_media.${fallbackExt}`;
  }
  if (!/\.[a-z0-9]{2,5}$/i.test(cleaned)) {
    return `${cleaned}.${fallbackExt}`;
  }
  return cleaned;
}
