import { describe, expect, it } from 'vitest';
import {
  detectPlatformFromUrl,
  extractUrlFromSharedText,
} from '../providers/platformRegistry';
import { DirectMediaProvider } from '../../server/providers/DirectMediaProvider';
import { ProviderRegistryMockable } from './helpers';
import { YouTubeProvider } from '../../server/providers/YouTubeProvider';
import { TikTokProvider } from '../../server/providers/TikTokProvider';
import {
  isAllowedMediaMimeType,
  isPrivateOrReservedIp,
  sanitizeFilename,
  validateSafeRemoteUrl,
} from '../../server/security/ssrfGuard';
import { formatBytes, formatDuration, formatEta, formatSpeed } from '../utils/formatters';

describe('FlashDown Smart Link Detection & URL Extraction', () => {
  it('detects all supported platforms accurately', () => {
    expect(detectPlatformFromUrl('https://www.youtube.com/watch?v=aqz-KE-bpKQ')).toBe('youtube');
    expect(detectPlatformFromUrl('https://youtu.be/aqz-KE-bpKQ')).toBe('youtube');
    expect(detectPlatformFromUrl('https://www.facebook.com/watch/?v=12345')).toBe('facebook');
    expect(detectPlatformFromUrl('https://www.instagram.com/reel/abc123/')).toBe('instagram');
    expect(detectPlatformFromUrl('https://www.tiktok.com/@creator/video/12345')).toBe('tiktok');
    expect(detectPlatformFromUrl('https://x.com/user/status/12345')).toBe('twitter');
    expect(detectPlatformFromUrl('https://soundcloud.com/artist/track')).toBe('soundcloud');
    expect(detectPlatformFromUrl('https://cdn.example.com/clip.mp4')).toBe('direct');
    expect(detectPlatformFromUrl('/api/samples/tokyo-rain-720p.mp4')).toBe('direct');
  });

  it('extracts clean URL from Android shared text payloads', () => {
    expect(
      extractUrlFromSharedText('Check out this video https://www.tiktok.com/@demo/video/999!')
    ).toBe('https://www.tiktok.com/@demo/video/999!');
    expect(extractUrlFromSharedText('/api/samples/midnight-session.mp3')).toBe(
      '/api/samples/midnight-session.mp3'
    );
    expect(extractUrlFromSharedText('plain text without link')).toBeNull();
  });
});

describe('Security: SSRF Guard & MIME Validation', () => {
  it('blocks loopback, private RFC1918, and cloud metadata IPs', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.0.0.5')).toBe(true);
    expect(isPrivateOrReservedIp('172.16.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.10')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);
  });

  it('rejects localhost and non-HTTP schemes in validateSafeRemoteUrl', async () => {
    const localRes = await validateSafeRemoteUrl('http://localhost:3000/secret');
    expect(localRes.safe).toBe(false);

    const fileRes = await validateSafeRemoteUrl('file:///etc/passwd');
    expect(fileRes.safe).toBe(false);

    const sampleRes = await validateSafeRemoteUrl('/api/samples/tokyo-rain-720p.mp4');
    expect(sampleRes.safe).toBe(true);
    expect(sampleRes.isInternalSample).toBe(true);
  });

  it('validates media MIME types and sanitizes filenames', () => {
    expect(isAllowedMediaMimeType('video/mp4')).toBe(true);
    expect(isAllowedMediaMimeType('audio/mpeg')).toBe(true);
    expect(isAllowedMediaMimeType('text/html')).toBe(false);
    expect(sanitizeFilename('../../etc/passwd')).toBe('etc_passwd.mp4');
    expect(sanitizeFilename('Tokyo Rain 720p.mp4')).toBe('Tokyo_Rain_720p.mp4');
  });
});

describe('Provider Contracts & Download Permissions', () => {
  it('verifies DirectMediaProvider permits built-in sample media with Range support', async () => {
    const direct = new DirectMediaProvider();
    expect(direct.canHandle('/api/samples/tokyo-rain-720p.mp4')).toBe(true);
    const perm = await direct.getDownloadPermission('/api/samples/tokyo-rain-720p.mp4');
    expect(perm.allowed).toBe(true);
    const formats = await direct.getAvailableFormats('/api/samples/tokyo-rain-720p.mp4');
    expect(formats.length).toBeGreaterThanOrEqual(2);
    expect(formats[0].resumable).toBe(true);
    const stream = await direct.getDownloadStream('/api/samples/tokyo-rain-720p.mp4', 'bytes=0-1023');
    expect(stream?.status).toBe(206);
    expect(stream?.contentLength).toBe(1024);
  });

  it('verifies YouTubeProvider honestly restricts direct downloads and offers official embed', async () => {
    const yt = new YouTubeProvider();
    expect(yt.canHandle('https://www.youtube.com/watch?v=aqz-KE-bpKQ')).toBe(true);
    expect(yt.validateUrl('https://www.youtube.com/watch?v=aqz-KE-bpKQ').valid).toBe(true);
    const perm = await yt.getDownloadPermission();
    expect(perm.allowed).toBe(false);
    expect(perm.status).toBe('official_view');
    expect(await yt.getAvailableFormats()).toEqual([]);
  });

  it('verifies TikTokProvider reports credential requirements without fake URLs', async () => {
    const tt = new TikTokProvider();
    expect(tt.canHandle('https://www.tiktok.com/@demo/video/123')).toBe(true);
    const perm = await tt.getDownloadPermission();
    expect(perm.allowed).toBe(false);
    expect(await tt.getAvailableFormats()).toEqual([]);
  });

  it('formats sizes, speeds, ETAs, and durations cleanly', () => {
    expect(formatBytes(1024 * 1024)).toBe('1.00 MB');
    expect(formatSpeed(512 * 1024)).toBe('512.0 KB/s');
    expect(formatEta(75)).toBe('1m 15s');
    expect(formatDuration(125)).toBe('02:05');
    expect(ProviderRegistryMockable).toBeDefined();
  });
});
