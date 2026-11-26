import fs from 'fs';
import path from 'path';
import { envConfig, runtimeAdminSettings } from '../config/env.ts';
import {
  BUILTIN_SAMPLE_PATHS,
  isAllowedMediaMimeType,
  validateSafeRemoteUrl,
} from '../security/ssrfGuard.ts';
import type {
  DownloadPermission,
  DownloadStreamResult,
  IMediaProvider,
  MediaFormat,
  MediaMetadata,
} from './types.ts';

const DIRECT_EXT_REGEX = /\.(mp4|webm|mov|m4v|mp3|m4a|aac|wav|ogg|opus)(\?.*)?$/i;

function guessFormatFromUrlOrMime(
  url: string,
  mimeType?: string
): {
  format: MediaFormat['format'];
  kind: 'video' | 'audio';
  mime: string;
  quality: string;
} {
  const lower = `${url} ${mimeType || ''}`.toLowerCase();
  if (lower.includes('.webm') || lower.includes('video/webm')) {
    return { format: 'WebM', kind: 'video', mime: 'video/webm', quality: 'Original' };
  }
  if (lower.includes('.mp3') || lower.includes('audio/mpeg')) {
    return { format: 'MP3', kind: 'audio', mime: 'audio/mpeg', quality: '192kbps' };
  }
  if (lower.includes('.m4a') || lower.includes('audio/mp4')) {
    return { format: 'M4A', kind: 'audio', mime: 'audio/mp4', quality: 'AAC' };
  }
  if (lower.includes('.aac') || lower.includes('audio/aac')) {
    return { format: 'AAC', kind: 'audio', mime: 'audio/aac', quality: 'Standard' };
  }
  if (lower.includes('.wav') || lower.includes('audio/wav')) {
    return { format: 'WAV', kind: 'audio', mime: 'audio/wav', quality: 'Lossless' };
  }
  if (lower.includes('.ogg') || lower.includes('.opus') || lower.includes('audio/ogg')) {
    return { format: 'OGG', kind: 'audio', mime: 'audio/ogg', quality: 'Standard' };
  }
  return { format: 'MP4', kind: 'video', mime: mimeType || 'video/mp4', quality: 'Original' };
}

function getLocalSamplePath(sampleUrl: string): string | null {
  if (!BUILTIN_SAMPLE_PATHS.has(sampleUrl)) return null;
  const filename = path.basename(sampleUrl);
  const baseDir = path.resolve(process.cwd(), 'server', 'samples');
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return fs.existsSync(resolved) ? resolved : null;
}

export class DirectMediaProvider implements IMediaProvider {
  readonly id = 'direct' as const;
  readonly name = 'Direct Media URL';
  readonly isConfigured = true;

  canHandle(url: string): boolean {
    const trimmed = url.trim();
    if (BUILTIN_SAMPLE_PATHS.has(trimmed)) return true;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
      return DIRECT_EXT_REGEX.test(parsed.pathname + parsed.search);
    } catch {
      return false;
    }
  }

  validateUrl(url: string): { valid: boolean; reason?: string } {
    if (BUILTIN_SAMPLE_PATHS.has(url.trim())) {
      return { valid: true };
    }
    try {
      const parsed = new URL(url.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { valid: false, reason: 'Only HTTP/HTTPS direct media links are allowed.' };
      }
      return { valid: true };
    } catch {
      return { valid: false, reason: 'Invalid direct media URL.' };
    }
  }

  private async probeRemoteHead(url: string): Promise<{
    mimeType: string;
    sizeBytes?: number;
    resumable: boolean;
    title: string;
  }> {
    const ssrf = await validateSafeRemoteUrl(url);
    if (!ssrf.safe) {
      throw new Error(ssrf.reason || 'URL failed security validation.');
    }

    if (ssrf.isInternalSample) {
      const localFile = getLocalSamplePath(url);
      if (!localFile) throw new Error('Built-in sample asset not found.');
      const stat = fs.statSync(localFile);
      const isMp3 = localFile.endsWith('.mp3');
      return {
        mimeType: isMp3 ? 'audio/mpeg' : 'video/mp4',
        sizeBytes: stat.size,
        resumable: true,
        title: isMp3
          ? 'Midnight Synth Session (Permitted Sample)'
          : 'Tokyo Rain Documentary Clip (Permitted Sample)',
      };
    }

    const headResp = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(7000),
    });

    if (headResp.status >= 300 && headResp.status < 400) {
      const location = headResp.headers.get('location');
      if (!location) throw new Error('Redirect response missing destination.');
      const resolvedLocation = new URL(location, url).toString();
      const redirectCheck = await validateSafeRemoteUrl(resolvedLocation);
      if (!redirectCheck.safe) {
        throw new Error(redirectCheck.reason || 'Redirect destination blocked.');
      }
    }

    if (!headResp.ok && headResp.status !== 405) {
      throw new Error(`Source server returned HTTP ${headResp.status}.`);
    }

    const contentType = headResp.headers.get('content-type') || '';
    if (contentType && !isAllowedMediaMimeType(contentType, url)) {
      throw new Error(
        `Source returned unsupported MIME type (${contentType}). Only direct video/audio streams are permitted.`
      );
    }

    const contentLengthHeader = headResp.headers.get('content-length');
    const sizeBytes = contentLengthHeader ? Number(contentLengthHeader) : undefined;
    const maxBytes = runtimeAdminSettings.maxFileSizeMb * 1024 * 1024 || envConfig.maxDownloadBytes;
    if (sizeBytes && sizeBytes > maxBytes) {
      throw new Error(
        `File exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).`
      );
    }

    const acceptRanges = (headResp.headers.get('accept-ranges') || '').toLowerCase();
    const parsedUrl = new URL(url);
    const baseName = decodeURIComponent(path.basename(parsedUrl.pathname)) || 'Direct Media File';

    return {
      mimeType: contentType.split(';')[0].trim() || guessFormatFromUrlOrMime(url).mime,
      sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : undefined,
      resumable: acceptRanges.includes('bytes'),
      title: baseName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
    };
  }

  async getMetadata(url: string): Promise<MediaMetadata> {
    const trimmed = url.trim();
    const probe = await this.probeRemoteHead(trimmed);
    const isAudio = probe.mimeType.startsWith('audio/');
    return {
      title: probe.title,
      author: BUILTIN_SAMPLE_PATHS.has(trimmed)
        ? 'FlashDown Permitted Sample Library'
        : new URL(trimmed).hostname,
      thumbnailUrl: BUILTIN_SAMPLE_PATHS.has(trimmed)
        ? isAudio
          ? '/src/assets/images/sample_audio_cover_1795711098671.jpg'
          : '/src/assets/images/sample_media_city_1795711099141.jpg'
        : undefined,
      durationSec: BUILTIN_SAMPLE_PATHS.has(trimmed) ? (isAudio ? 10 : 8) : undefined,
      sourceUrl: trimmed,
      officialWatchUrl: trimmed,
      platform: 'direct',
      platformName: 'Direct Media URL',
    };
  }

  async getAvailableFormats(url: string): Promise<MediaFormat[]> {
    const trimmed = url.trim();
    if (trimmed === '/api/samples/tokyo-rain-720p.mp4') {
      const stat720 = fs.statSync(getLocalSamplePath('/api/samples/tokyo-rain-720p.mp4')!);
      const stat480 = fs.statSync(getLocalSamplePath('/api/samples/tokyo-rain-480p.mp4')!);
      return [
        {
          id: 'sample-720p',
          label: '720p HD (MP4)',
          format: 'MP4',
          quality: '720p HD',
          mimeType: 'video/mp4',
          sizeBytes: stat720.size,
          resumable: true,
          downloadUrl: '/api/samples/tokyo-rain-720p.mp4',
          kind: 'video',
        },
        {
          id: 'sample-480p',
          label: '480p SD (MP4)',
          format: 'MP4',
          quality: '480p',
          mimeType: 'video/mp4',
          sizeBytes: stat480.size,
          resumable: true,
          downloadUrl: '/api/samples/tokyo-rain-480p.mp4',
          kind: 'video',
        },
      ];
    }

    const probe = await this.probeRemoteHead(trimmed);
    const guessed = guessFormatFromUrlOrMime(trimmed, probe.mimeType);
    return [
      {
        id: `direct-${guessed.format.toLowerCase()}`,
        label: `${guessed.quality} (${guessed.format})`,
        format: guessed.format,
        quality: guessed.quality,
        mimeType: probe.mimeType || guessed.mime,
        sizeBytes: probe.sizeBytes,
        resumable: probe.resumable,
        downloadUrl: trimmed,
        kind: guessed.kind,
      },
    ];
  }

  async getDownloadPermission(url: string): Promise<DownloadPermission> {
    try {
      await this.probeRemoteHead(url.trim());
      return {
        allowed: true,
        status: 'permitted',
        reason: 'Direct downloadable media verified with safe MIME type and network checks.',
      };
    } catch (err) {
      return {
        allowed: false,
        status: 'unsupported',
        reason: err instanceof Error ? err.message : 'Unable to verify direct media URL.',
      };
    }
  }

  async getDownloadStream(url: string, rangeHeader?: string): Promise<DownloadStreamResult | null> {
    const ssrf = await validateSafeRemoteUrl(url);
    if (!ssrf.safe) {
      throw new Error(ssrf.reason || 'Blocked unsafe URL.');
    }

    if (ssrf.isInternalSample) {
      const filePath = getLocalSamplePath(url);
      if (!filePath) return null;
      const stat = fs.statSync(filePath);
      const mimeType = filePath.endsWith('.mp3') ? 'audio/mpeg' : 'video/mp4';

      if (rangeHeader) {
        const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
        if (match) {
          const start = match[1] ? Number(match[1]) : 0;
          const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
          if (start >= stat.size || start > end) {
            throw new Error('Requested byte range not satisfiable.');
          }
          const chunkSize = end - start + 1;
          return {
            stream: fs.createReadStream(filePath, { start, end }),
            status: 206,
            headers: {
              'Content-Type': mimeType,
              'Content-Length': String(chunkSize),
              'Content-Range': `bytes ${start}-${end}/${stat.size}`,
              'Accept-Ranges': 'bytes',
            },
            contentLength: chunkSize,
          };
        }
      }

      return {
        stream: fs.createReadStream(filePath),
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Content-Length': String(stat.size),
          'Accept-Ranges': 'bytes',
        },
        contentLength: stat.size,
      };
    }

    const reqHeaders: Record<string, string> = {};
    if (rangeHeader && /^bytes=\d+-\d*$/.test(rangeHeader.trim())) {
      reqHeaders.Range = rangeHeader.trim();
    }

    const resp = await fetch(url, {
      method: 'GET',
      headers: reqHeaders,
      redirect: 'manual',
      signal: AbortSignal.timeout(30000),
    });

    if (resp.status >= 300 && resp.status < 400) {
      throw new Error('Upstream redirect during stream is blocked; please resolve the final URL.');
    }

    if (!resp.ok || !resp.body) {
      throw new Error(`Upstream stream error (HTTP ${resp.status}).`);
    }

    const contentType = resp.headers.get('content-type') || '';
    if (!isAllowedMediaMimeType(contentType, url)) {
      throw new Error(`Blocked non-media content type: ${contentType || 'unknown'}.`);
    }

    const contentLengthHeader = resp.headers.get('content-length');
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : undefined;
    const maxBytes = runtimeAdminSettings.maxFileSizeMb * 1024 * 1024 || envConfig.maxDownloadBytes;
    if (contentLength && contentLength > maxBytes) {
      throw new Error('File size exceeds server limit.');
    }

    const outHeaders: Record<string, string> = {
      'Content-Type': contentType.split(';')[0].trim(),
      'Accept-Ranges': resp.headers.get('accept-ranges') || 'none',
    };
    if (contentLengthHeader) outHeaders['Content-Length'] = contentLengthHeader;
    const contentRange = resp.headers.get('content-range');
    if (contentRange) outHeaders['Content-Range'] = contentRange;

    return {
      stream: resp.body,
      status: resp.status === 206 ? 206 : 200,
      headers: outHeaders,
      contentLength,
    };
  }
}
