import { envConfig } from '../config/env.ts';
import type {
  DownloadPermission,
  DownloadStreamResult,
  IMediaProvider,
  MediaFormat,
  MediaMetadata,
} from './types.ts';

const FACEBOOK_HOST_REGEX = /^((www|m|web|l)\.)?(facebook\.com|fb\.watch|fb\.com)$/i;

export class FacebookProvider implements IMediaProvider {
  readonly id = 'facebook' as const;
  readonly name = 'Facebook';
  readonly isConfigured = Boolean(envConfig.providers.facebookAccessToken);

  canHandle(url: string): boolean {
    try {
      const parsed = new URL(url.trim());
      return FACEBOOK_HOST_REGEX.test(parsed.hostname);
    } catch {
      return false;
    }
  }

  validateUrl(url: string): { valid: boolean; reason?: string } {
    if (!this.canHandle(url)) {
      return { valid: false, reason: 'Please enter a valid facebook.com or fb.watch video link.' };
    }
    return { valid: true };
  }

  async getMetadata(url: string): Promise<MediaMetadata> {
    return {
      title: 'Facebook Video / Reel',
      author: 'Facebook',
      sourceUrl: url,
      officialWatchUrl: url,
      platform: 'facebook',
      platformName: 'Facebook',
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
          'Facebook Graph API access token is not configured. Authorized Facebook video exports require user-owned OAuth permissions.',
        setupInstructions:
          'Configure FACEBOOK_ACCESS_TOKEN in server environment variables for authorized Meta Graph API video retrieval.',
        requiredEnvVars: ['FACEBOOK_ACCESS_TOKEN'],
        officialActionLabel: 'Open on Facebook',
      };
    }

    return {
      allowed: false,
      status: 'official_view',
      reason:
        'Meta Graph API token is configured; only user-owned or explicitly authorized Page video endpoints can be exported.',
      officialActionLabel: 'Open on Facebook',
    };
  }

  async getDownloadStream(): Promise<DownloadStreamResult | null> {
    return null;
  }
}
