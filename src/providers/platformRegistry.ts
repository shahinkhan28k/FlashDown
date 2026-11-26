import type { PlatformId } from '../types/media';

export interface PlatformGuide {
  id: PlatformId;
  name: string;
  accentColor: string;
  supportStatus: 'authorized_api' | 'official_embed' | 'android_saf' | 'direct_stream' | 'restricted';
  statusLabel: string;
  shortDescription: string;
  howToSteps: string[];
  linkHandlingNote: string;
  sampleTestUrl?: string;
}

export const SUPPORTED_PLATFORMS: PlatformGuide[] = [
  {
    id: 'youtube',
    name: 'YouTube',
    accentColor: '#FF2D2D',
    supportStatus: 'official_embed',
    statusLabel: 'Official Embedded Play',
    shortDescription: 'Official oEmbed inspection, Data API v3 search, and embedded playback.',
    howToSteps: [
      'Copy any YouTube video or Shorts URL.',
      'Paste it into FlashDown Search or share directly from the YouTube app.',
      'Play seamlessly in the built-in official embedded player (YouTube ToS prohibits unauthorized stream downloads).',
    ],
    linkHandlingNote: 'Supports youtube.com, youtu.be, and music.youtube.com links.',
    sampleTestUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp Status',
    accentColor: '#25D366',
    supportStatus: 'android_saf',
    statusLabel: 'Android Device Saver',
    shortDescription: 'Save accessible local status photos and videos on Android via Storage Access Framework.',
    howToSteps: [
      'Open Settings > WhatsApp Status Saver.',
      'On Android, grant Storage Access Framework folder permission for accessible status media.',
      'Preview, favorite, or save permitted status photos and videos into your FlashDown library.',
    ],
    linkHandlingNote: 'Local device media only; does not bypass WhatsApp encryption or private folders.',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    accentColor: '#1877F2',
    supportStatus: 'authorized_api',
    statusLabel: 'Authorized API',
    shortDescription: 'Authorized Meta Graph API retrieval for user-owned or permitted Page videos.',
    howToSteps: [
      'Tap Share on a permitted Facebook video or Reel and pick FlashDown.',
      'FlashDown validates the link against the Meta Graph API integration.',
      'Requires FACEBOOK_ACCESS_TOKEN on the backend for authorized media exports.',
    ],
    linkHandlingNote: 'Supports facebook.com and fb.watch URLs.',
  },
  {
    id: 'twitter',
    name: 'Twitter/X',
    accentColor: '#E5E7EB',
    supportStatus: 'authorized_api',
    statusLabel: 'Authorized API / oEmbed',
    shortDescription: 'Public post oEmbed lookup and X API v2 media metadata inspection.',
    howToSteps: [
      'Share or copy any x.com or twitter.com post link.',
      'Paste in Search to inspect post details.',
      'Configure TWITTER_BEARER_TOKEN on the server for X API v2 access.',
    ],
    linkHandlingNote: 'Supports x.com and twitter.com status URLs.',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    accentColor: '#25F4EE',
    supportStatus: 'authorized_api',
    statusLabel: 'oEmbed / Display API',
    shortDescription: 'Real TikTok oEmbed metadata lookup and creator-authorized Display API workflow.',
    howToSteps: [
      'Tap Share in TikTok and select FlashDown or Copy Link.',
      'FlashDown fetches real title, creator, and thumbnail via TikTok oEmbed.',
      'Authorized exports require TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET.',
    ],
    linkHandlingNote: 'Supports tiktok.com and vm.tiktok.com links.',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    accentColor: '#E1306C',
    supportStatus: 'authorized_api',
    statusLabel: 'Authorized Graph API',
    shortDescription: 'Authorized Instagram Graph API support for user-owned Reels and media.',
    howToSteps: [
      'Share an Instagram Reel or Post link to FlashDown.',
      'FlashDown validates the URL and checks Graph API credentials.',
      'Configure INSTAGRAM_ACCESS_TOKEN on the backend for Professional account exports.',
    ],
    linkHandlingNote: 'Supports instagram.com/reel and instagram.com/p links.',
  },
  {
    id: 'pinterest',
    name: 'Pinterest',
    accentColor: '#E60023',
    supportStatus: 'restricted',
    statusLabel: 'Official View / API v5',
    shortDescription: 'Validates Pinterest pins and opens official pin media.',
    howToSteps: [
      'Copy a pinterest.com or pin.it link.',
      'Paste in Search to validate and open the official pin.',
    ],
    linkHandlingNote: 'Third-party scraping is not performed; requires official Pinterest API v5 OAuth.',
  },
  {
    id: 'kwai',
    name: 'Kwai',
    accentColor: '#FF6B00',
    supportStatus: 'restricted',
    statusLabel: 'Official App Only',
    shortDescription: 'Recognizes Kwai links and directs users to creator-permitted in-app saving.',
    howToSteps: [
      'Paste a kwai.com link to verify its destination.',
      'Use Kwai’s official Save button when the creator allows downloads.',
    ],
    linkHandlingNote: 'Kwai has no public third-party download API.',
  },
  {
    id: 'threads',
    name: 'Threads',
    accentColor: '#D4D4D8',
    supportStatus: 'restricted',
    statusLabel: 'Official View / Meta API',
    shortDescription: 'Validates Threads post URLs and links to official Threads viewing.',
    howToSteps: [
      'Copy a threads.net or threads.com post link.',
      'FlashDown verifies the link and provides quick official viewing.',
    ],
    linkHandlingNote: 'Respects Meta Threads API permissions.',
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    accentColor: '#FFFC00',
    supportStatus: 'restricted',
    statusLabel: 'Protected / Official View',
    shortDescription: 'Recognizes Snapchat Spotlight & Story URLs without bypassing platform protections.',
    howToSteps: [
      'Paste a snapchat.com link to verify.',
      'Open directly in Snapchat to view.',
    ],
    linkHandlingNote: 'Snapchat Stories and Spotlight media are restricted against external download.',
  },
  {
    id: 'dailymotion',
    name: 'Dailymotion',
    accentColor: '#A855F7',
    supportStatus: 'official_embed',
    statusLabel: 'oEmbed & Embedded Play',
    shortDescription: 'Fetches real Dailymotion oEmbed metadata and supports embedded playback.',
    howToSteps: [
      'Paste any dailymotion.com/video/... URL.',
      'Inspect real video metadata and play via the official embedded player.',
    ],
    linkHandlingNote: 'Supports dailymotion.com and dai.ly links.',
  },
  {
    id: 'soundcloud',
    name: 'SoundCloud',
    accentColor: '#FF5500',
    supportStatus: 'official_embed',
    statusLabel: 'oEmbed & Audio Player',
    shortDescription: 'Official SoundCloud oEmbed metadata, embedded audio player, and API credential gating.',
    howToSteps: [
      'Paste a soundcloud.com track link in Search or Music.',
      'Play directly via the official SoundCloud embedded widget.',
      'Set SOUNDCLOUD_CLIENT_ID for creator-permitted downloads.',
    ],
    linkHandlingNote: 'Supports soundcloud.com and on.soundcloud.com links.',
  },
];

export function detectPlatformFromUrl(rawUrl: string): PlatformId | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/api/samples/')) return 'direct';

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (/^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)$/.test(host)) return 'youtube';
    if (/^((www|m|web|l)\.)?(facebook\.com|fb\.watch|fb\.com)$/.test(host)) return 'facebook';
    if (/^((www|m)\.)?(instagram\.com|instagr\.am)$/.test(host)) return 'instagram';
    if (/^((www|m|vm|vt)\.)?tiktok\.com$/.test(host)) return 'tiktok';
    if (/^((www|m|mobile)\.)?(twitter\.com|x\.com)$/.test(host)) return 'twitter';
    if (/^((www|m|on)\.)?soundcloud\.com$/.test(host)) return 'soundcloud';
    if (/^(wa\.me|whatsapp\.com|api\.whatsapp\.com)$/.test(host)) return 'whatsapp';
    if (/^((www|[a-z]{2})\.)?(pinterest\.com|pin\.it)$/.test(host)) return 'pinterest';
    if (/^((www|m|s)\.)?(kwai\.com|kw\.ai)$/.test(host)) return 'kwai';
    if (/^(www\.)?threads\.(net|com)$/.test(host)) return 'threads';
    if (/^((www|story|t)\.)?snapchat\.com$/.test(host)) return 'snapchat';
    if (/^((www|m)\.)?(dailymotion\.com|dai\.ly)$/.test(host)) return 'dailymotion';
    if (/\.(mp4|webm|mov|m4v|mp3|m4a|aac|wav|ogg|opus)(\?.*)?$/i.test(parsed.pathname + parsed.search)) {
      return 'direct';
    }
    return 'direct';
  } catch {
    return null;
  }
}

export function extractUrlFromSharedText(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/api/samples/')) return trimmed;
  const match = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
  return match ? match[0] : null;
}

export function getPlatformLabel(id: PlatformId): string {
  if (id === 'direct') return 'Direct Media';
  return SUPPORTED_PLATFORMS.find((p) => p.id === id)?.name || id;
}
