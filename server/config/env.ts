import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

interface FirebaseAppletConfig {
  projectId?: string;
}

function loadFirebaseProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
      if (parsed.projectId) {
        return parsed.projectId;
      }
    }
  } catch {
    // Fallback to env var if config cannot be read
  }
  return process.env.FIREBASE_PROJECT_ID || '';
}

const adminEmailsRaw = process.env.ADMIN_EMAILS || 'shahinkhan28r@gmail.com';

export const envConfig = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  firebaseProjectId: loadFirebaseProjectId(),
  adminEmails: adminEmailsRaw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  maxDownloadBytes: Number(process.env.MAX_DOWNLOAD_MB || 500) * 1024 * 1024,
  rateLimitPerMin: Number(process.env.RATE_LIMIT_PER_MIN || 60),
  providers: {
    youtubeApiKey: process.env.YOUTUBE_API_KEY || '',
    facebookAccessToken: process.env.FACEBOOK_ACCESS_TOKEN || '',
    instagramAccessToken: process.env.INSTAGRAM_ACCESS_TOKEN || '',
    tiktokClientKey: process.env.TIKTOK_CLIENT_KEY || '',
    tiktokClientSecret: process.env.TIKTOK_CLIENT_SECRET || '',
    twitterBearerToken: process.env.TWITTER_BEARER_TOKEN || '',
    soundcloudClientId: process.env.SOUNDCLOUD_CLIENT_ID || '',
  },
};

export interface RuntimeAdminSettings {
  maintenanceMode: boolean;
  rateLimitPerMinute: number;
  maxFileSizeMb: number;
}

export const runtimeAdminSettings: RuntimeAdminSettings = {
  maintenanceMode: false,
  rateLimitPerMinute: envConfig.rateLimitPerMin,
  maxFileSizeMb: Math.round(envConfig.maxDownloadBytes / (1024 * 1024)),
};
