import { DirectMediaProvider } from './DirectMediaProvider.ts';
import { FacebookProvider } from './FacebookProvider.ts';
import { GenericAuthorizedMediaProvider } from './GenericAuthorizedMediaProvider.ts';
import { InstagramProvider } from './InstagramProvider.ts';
import { SoundCloudProvider } from './SoundCloudProvider.ts';
import { TikTokProvider } from './TikTokProvider.ts';
import { TwitterProvider } from './TwitterProvider.ts';
import { YouTubeProvider } from './YouTubeProvider.ts';
import type { IMediaProvider, ProviderInspectResult } from './types.ts';

interface CacheEntry {
  expiresAt: number;
  result: ProviderInspectResult;
}

class ProviderRegistry {
  readonly directProvider = new DirectMediaProvider();
  private readonly providers: IMediaProvider[] = [
    this.directProvider,
    new YouTubeProvider(),
    new FacebookProvider(),
    new InstagramProvider(),
    new TikTokProvider(),
    new TwitterProvider(),
    new SoundCloudProvider(),
    new GenericAuthorizedMediaProvider(),
  ];

  private readonly inspectCache = new Map<string, CacheEntry>();
  private readonly cacheTtlMs = 60_000;

  findProvider(url: string): IMediaProvider | null {
    for (const provider of this.providers) {
      if (provider.canHandle(url)) {
        return provider;
      }
    }
    return null;
  }

  async inspectUrl(url: string): Promise<ProviderInspectResult> {
    const normalized = url.trim();
    const cached = this.inspectCache.get(normalized);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.result;
    }

    const provider = this.findProvider(normalized);
    if (!provider) {
      // Check if it looks like a valid HTTP/HTTPS URL whose content-type might be direct media
      try {
        const parsed = new URL(normalized);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          const perm = await this.directProvider.getDownloadPermission(normalized);
          if (perm.allowed) {
            const metadata = await this.directProvider.getMetadata(normalized);
            const formats = await this.directProvider.getAvailableFormats(normalized);
            const result: ProviderInspectResult = {
              valid: true,
              platform: 'direct',
              platformName: 'Direct Media URL',
              metadata,
              formats,
              permission: perm,
            };
            this.inspectCache.set(normalized, { expiresAt: Date.now() + this.cacheTtlMs, result });
            return result;
          }
          return {
            valid: false,
            platform: 'direct',
            platformName: 'Unsupported Link',
            formats: [],
            permission: {
              allowed: false,
              status: 'unsupported',
              reason: perm.reason,
              officialActionLabel: 'Open Link in Browser',
            },
            error: perm.reason,
          };
        }
      } catch {
        // Not a URL
      }

      return {
        valid: false,
        platform: 'direct',
        platformName: 'Invalid URL',
        formats: [],
        permission: {
          allowed: false,
          status: 'unsupported',
          reason:
            'Please paste a valid media link (e.g., https://..., MP4/MP3 direct URL, YouTube, TikTok, Instagram, Facebook, X, or SoundCloud).',
        },
        error: 'Invalid or unsupported URL.',
      };
    }

    const validation = provider.validateUrl(normalized);
    if (!validation.valid) {
      return {
        valid: false,
        platform: provider.id,
        platformName: provider.name,
        formats: [],
        permission: {
          allowed: false,
          status: 'unsupported',
          reason: validation.reason || 'Invalid URL for this platform.',
        },
        error: validation.reason,
      };
    }

    const [metadata, permission] = await Promise.all([
      provider.getMetadata(normalized),
      provider.getDownloadPermission(normalized),
    ]);

    const formats = permission.allowed
      ? await provider.getAvailableFormats(normalized, metadata)
      : [];

    const result: ProviderInspectResult = {
      valid: true,
      platform: metadata.platform,
      platformName: metadata.platformName,
      metadata,
      formats,
      permission,
    };

    this.inspectCache.set(normalized, { expiresAt: Date.now() + this.cacheTtlMs, result });
    return result;
  }

  getProviderStatuses() {
    return this.providers.map((p) => ({
      id: p.id,
      name: p.name,
      configured: p.isConfigured,
    }));
  }
}

export const providerRegistry = new ProviderRegistry();
