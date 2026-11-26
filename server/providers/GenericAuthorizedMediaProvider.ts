import type {
  DownloadPermission,
  DownloadStreamResult,
  IMediaProvider,
  MediaFormat,
  MediaMetadata,
  PlatformId,
} from './types.ts';

interface PlatformPattern {
  id: PlatformId;
  name: string;
  hostRegex: RegExp;
  status: DownloadPermission['status'];
  reason: string;
  officialActionLabel: string;
}

const GENERIC_PLATFORMS: PlatformPattern[] = [
  {
    id: 'dailymotion',
    name: 'Dailymotion',
    hostRegex: /^((www|m)\.)?(dailymotion\.com|dai\.ly)$/i,
    status: 'official_view',
    reason:
      'Dailymotion supports official embedded playback and metadata lookup. Direct file downloads are restricted unless licensed.',
    officialActionLabel: 'Play Embedded / Open Dailymotion',
  },
  {
    id: 'pinterest',
    name: 'Pinterest',
    hostRegex: /^((www|[a-z]{2})\.)?(pinterest\.com|pin\.it)$/i,
    status: 'official_view',
    reason:
      'Pinterest pins require an authorized Pinterest API v5 OAuth integration to retrieve permitted creator media.',
    officialActionLabel: 'Open on Pinterest',
  },
  {
    id: 'threads',
    name: 'Threads',
    hostRegex: /^((www)\.)?threads\.(net|com)$/i,
    status: 'official_view',
    reason:
      'Threads posts can be viewed officially on Threads; downloading requires Meta Threads API authorization.',
    officialActionLabel: 'Open on Threads',
  },
  {
    id: 'kwai',
    name: 'Kwai',
    hostRegex: /^((www|m|s)\.)?(kwai\.com|kw\.ai)$/i,
    status: 'unsupported',
    reason:
      'Kwai does not provide a public third-party download API. Use the official Kwai app Save option where enabled by the creator.',
    officialActionLabel: 'Open on Kwai',
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    hostRegex: /^((www|story|t)\.)?snapchat\.com$/i,
    status: 'unsupported',
    reason:
      'Snapchat Spotlight & Stories are protected against third-party downloads. Open in Snapchat directly.',
    officialActionLabel: 'Open on Snapchat',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp Status',
    hostRegex: /^(wa\.me|whatsapp\.com|api\.whatsapp\.com)$/i,
    status: 'android_saf',
    reason:
      'WhatsApp Status media is stored locally on Android devices and cannot be fetched from a web URL. Use the WhatsApp Status Saver tool with Android Storage Access Framework permissions.',
    officialActionLabel: 'Open Status Saver Tool',
  },
];

export class GenericAuthorizedMediaProvider implements IMediaProvider {
  readonly id = 'dailymotion' as const;
  readonly name = 'Supported Platforms';
  readonly isConfigured = true;

  private matchPlatform(url: string): PlatformPattern | null {
    try {
      const parsed = new URL(url.trim());
      return GENERIC_PLATFORMS.find((p) => p.hostRegex.test(parsed.hostname)) || null;
    } catch {
      return null;
    }
  }

  canHandle(url: string): boolean {
    return this.matchPlatform(url) !== null;
  }

  validateUrl(url: string): { valid: boolean; reason?: string } {
    const matched = this.matchPlatform(url);
    if (!matched) {
      return { valid: false, reason: 'Unsupported platform URL.' };
    }
    return { valid: true };
  }

  async getMetadata(url: string): Promise<MediaMetadata> {
    const matched = this.matchPlatform(url);
    if (!matched) {
      return {
        title: 'External Media Link',
        sourceUrl: url,
        officialWatchUrl: url,
        platform: 'direct',
        platformName: 'Web Link',
      };
    }

    if (matched.id === 'dailymotion') {
      try {
        const resp = await fetch(
          `https://www.dailymotion.com/services/oembed?url=${encodeURIComponent(url.trim())}&format=json`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (resp.ok) {
          const data = (await resp.json()) as {
            title?: string;
            author_name?: string;
            thumbnail_url?: string;
          };
          const videoIdMatch = url.match(/video\/([a-zA-Z0-9]+)/);
          return {
            title: data.title || 'Dailymotion Video',
            author: data.author_name || 'Dailymotion',
            thumbnailUrl: data.thumbnail_url,
            sourceUrl: url,
            officialWatchUrl: url,
            embedUrl: videoIdMatch
              ? `https://www.dailymotion.com/embed/video/${videoIdMatch[1]}`
              : undefined,
            platform: 'dailymotion',
            platformName: 'Dailymotion',
          };
        }
      } catch {
        // Fallback
      }
    }

    return {
      title: `${matched.name} Media`,
      author: matched.name,
      sourceUrl: url,
      officialWatchUrl: url,
      platform: matched.id,
      platformName: matched.name,
    };
  }

  async getAvailableFormats(): Promise<MediaFormat[]> {
    return [];
  }

  async getDownloadPermission(url: string): Promise<DownloadPermission> {
    const matched = this.matchPlatform(url);
    if (!matched) {
      return {
        allowed: false,
        status: 'unsupported',
        reason: 'This URL does not point to a supported direct media stream or authorized provider.',
      };
    }

    return {
      allowed: false,
      status: matched.status,
      reason: matched.reason,
      officialActionLabel: matched.officialActionLabel,
    };
  }

  async getDownloadStream(): Promise<DownloadStreamResult | null> {
    return null;
  }
}
