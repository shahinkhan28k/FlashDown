import { envConfig } from '../config/env.ts';
import type {
  DownloadPermission,
  DownloadStreamResult,
  IMediaProvider,
  MediaFormat,
  MediaMetadata,
} from './types.ts';

const TWITTER_HOST_REGEX = /^((www|m|mobile)\.)?(twitter\.com|x\.com)$/i;

export class TwitterProvider implements IMediaProvider {
  readonly id = 'twitter' as const;
  readonly name = 'Twitter / X';
  readonly isConfigured = Boolean(envConfig.providers.twitterBearerToken);

  canHandle(url: string): boolean {
    try {
      const parsed = new URL(url.trim());
      return TWITTER_HOST_REGEX.test(parsed.hostname);
    } catch {
      return false;
    }
  }

  validateUrl(url: string): { valid: boolean; reason?: string } {
    if (!this.canHandle(url)) {
      return { valid: false, reason: 'Please enter a valid x.com or twitter.com status URL.' };
    }
    return { valid: true };
  }

  async getMetadata(url: string): Promise<MediaMetadata> {
    try {
      const oembedResp = await fetch(
        `https://publish.twitter.com/oembed?url=${encodeURIComponent(url.trim())}`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (oembedResp.ok) {
        const data = (await oembedResp.json()) as {
          author_name?: string;
          url?: string;
        };
        return {
          title: `Post by ${data.author_name || 'X User'}`,
          author: data.author_name || 'X',
          sourceUrl: url,
          officialWatchUrl: data.url || url,
          platform: 'twitter',
          platformName: 'Twitter / X',
        };
      }
    } catch {
      // Fallback
    }

    return {
      title: 'X / Twitter Media Post',
      author: 'X',
      sourceUrl: url,
      officialWatchUrl: url,
      platform: 'twitter',
      platformName: 'Twitter / X',
    };
  }

  async getAvailableFormats(): Promise<MediaFormat[]> {
    return [];
  }

  async getDownloadPermission(): Promise<DownloadPermission> {
    return {
      allowed: false,
      status: this.isConfigured ? 'official_view' : 'requires_credentials',
      reason: this.isConfigured
        ? 'X API Bearer Token is configured for metadata inspection. Direct media download depends on post permissions and X developer tier.'
        : 'Twitter/X API credentials (TWITTER_BEARER_TOKEN) are not configured on this server.',
      setupInstructions:
        'Add TWITTER_BEARER_TOKEN in your server environment variables to enable authorized X API v2 media metadata inspection.',
      requiredEnvVars: ['TWITTER_BEARER_TOKEN'],
      officialActionLabel: 'Open Post on X',
    };
  }

  async getDownloadStream(): Promise<DownloadStreamResult | null> {
    return null;
  }
}
