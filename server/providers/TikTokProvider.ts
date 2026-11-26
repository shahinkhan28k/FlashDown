import { envConfig } from '../config/env.ts';
import type {
  DownloadPermission,
  DownloadStreamResult,
  IMediaProvider,
  MediaFormat,
  MediaMetadata,
} from './types.ts';

const TIKTOK_HOST_REGEX = /^((www|m|vm|vt)\.)?tiktok\.com$/i;

export class TikTokProvider implements IMediaProvider {
  readonly id = 'tiktok' as const;
  readonly name = 'TikTok';
  readonly isConfigured = Boolean(
    envConfig.providers.tiktokClientKey && envConfig.providers.tiktokClientSecret
  );

  canHandle(url: string): boolean {
    try {
      const parsed = new URL(url.trim());
      return TIKTOK_HOST_REGEX.test(parsed.hostname);
    } catch {
      return false;
    }
  }

  validateUrl(url: string): { valid: boolean; reason?: string } {
    if (!this.canHandle(url)) {
      return { valid: false, reason: 'Please provide a valid tiktok.com video link.' };
    }
    return { valid: true };
  }

  async getMetadata(url: string): Promise<MediaMetadata> {
    try {
      const oembedResp = await fetch(
        `https://www.tiktok.com/oembed?url=${encodeURIComponent(url.trim())}`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (oembedResp.ok) {
        const data = (await oembedResp.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        return {
          title: data.title || 'TikTok Video',
          author: data.author_name || 'TikTok Creator',
          thumbnailUrl: data.thumbnail_url,
          sourceUrl: url,
          officialWatchUrl: url,
          platform: 'tiktok',
          platformName: 'TikTok',
        };
      }
    } catch {
      // Graceful fallback
    }

    return {
      title: 'TikTok Video',
      author: 'TikTok',
      sourceUrl: url,
      officialWatchUrl: url,
      platform: 'tiktok',
      platformName: 'TikTok',
    };
  }

  async getAvailableFormats(): Promise<MediaFormat[]> {
    return [];
  }

  async getDownloadPermission(): Promise<DownloadPermission> {
    if (!this.isConfigured) {
      return {
        allowed: false,
        status: 'requires_credentials',
        reason:
          'TikTok API credentials are not configured on the server, or this creator video does not permit third-party downloads.',
        setupInstructions:
          'Configure TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in server environment variables for authorized TikTok Display API access, or open the video directly on TikTok.',
        requiredEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
        officialActionLabel: 'Open on TikTok',
      };
    }

    return {
      allowed: false,
      status: 'official_view',
      reason:
        'TikTok Display API credentials are configured, but direct MP4 download requires creator-authorized export permission. Open in TikTok to save if creator allows.',
      officialActionLabel: 'Open on TikTok',
    };
  }

  async getDownloadStream(): Promise<DownloadStreamResult | null> {
    return null;
  }
}
