import { envConfig } from '../config/env.ts';
import type {
  DownloadPermission,
  DownloadStreamResult,
  IMediaProvider,
  MediaFormat,
  MediaMetadata,
} from './types.ts';

const INSTAGRAM_HOST_REGEX = /^((www|m)\.)?(instagram\.com|instagr\.am)$/i;

export class InstagramProvider implements IMediaProvider {
  readonly id = 'instagram' as const;
  readonly name = 'Instagram';
  readonly isConfigured = Boolean(envConfig.providers.instagramAccessToken);

  canHandle(url: string): boolean {
    try {
      const parsed = new URL(url.trim());
      return INSTAGRAM_HOST_REGEX.test(parsed.hostname);
    } catch {
      return false;
    }
  }

  validateUrl(url: string): { valid: boolean; reason?: string } {
    if (!this.canHandle(url)) {
      return { valid: false, reason: 'Please enter a valid instagram.com Reel or Post URL.' };
    }
    return { valid: true };
  }

  async getMetadata(url: string): Promise<MediaMetadata> {
    const isReel = /\/reels?\//i.test(url);
    return {
      title: isReel ? 'Instagram Reel' : 'Instagram Media Post',
      author: 'Instagram',
      sourceUrl: url,
      officialWatchUrl: url,
      platform: 'instagram',
      platformName: 'Instagram',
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
        ? 'Instagram Graph API token is active. Downloading is restricted to your own authorized Instagram Professional account media.'
        : 'Instagram Graph API credentials (INSTAGRAM_ACCESS_TOKEN) are not configured on the server.',
      setupInstructions:
        'Add INSTAGRAM_ACCESS_TOKEN in server environment variables to query user-owned Instagram Graph API media.',
      requiredEnvVars: ['INSTAGRAM_ACCESS_TOKEN'],
      officialActionLabel: 'Open on Instagram',
    };
  }

  async getDownloadStream(): Promise<DownloadStreamResult | null> {
    return null;
  }
}
