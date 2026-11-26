import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Router } from 'express';

export const androidRouter = Router();

const ARTIFACT_CATALOG = [
  {
    filename: 'FlashDown-v1.0.0.apk',
    format: 'APK' as const,
    label: 'Android Installer (APK)',
    description: 'Universal signed release APK ready to install directly on Android devices.',
  },
  {
    filename: 'FlashDown-v1.0.0-playstore.aab',
    format: 'AAB' as const,
    label: 'Google Play App Bundle (AAB)',
    description: 'Signed Android App Bundle (.aab) formatted for Google Play Console upload.',
  },
];

const ALLOWLIST = new Set(ARTIFACT_CATALOG.map((a) => a.filename));

interface CachedMeta {
  mtimeMs: number;
  sizeBytes: number;
  sha256: string;
}

const metaCache = new Map<string, CachedMeta>();

function getArtifactsDir(): string {
  return path.resolve(process.cwd(), 'android-release');
}

function getArtifactMeta(fullPath: string): CachedMeta | null {
  if (!fs.existsSync(fullPath)) return null;
  const stat = fs.statSync(fullPath);
  const existing = metaCache.get(fullPath);
  if (existing && existing.mtimeMs === stat.mtimeMs && existing.sizeBytes === stat.size) {
    return existing;
  }
  const hash = crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex');
  const meta: CachedMeta = {
    mtimeMs: stat.mtimeMs,
    sizeBytes: stat.size,
    sha256: hash,
  };
  metaCache.set(fullPath, meta);
  return meta;
}

androidRouter.get('/artifacts', (_req, res) => {
  const dir = getArtifactsDir();
  const artifacts = ARTIFACT_CATALOG.map((entry) => {
    const fullPath = path.join(dir, entry.filename);
    const meta = getArtifactMeta(fullPath);
    return {
      ...entry,
      available: Boolean(meta),
      sizeBytes: meta?.sizeBytes ?? 0,
      sha256: meta?.sha256 ?? null,
      downloadUrl: `/api/android/download/${encodeURIComponent(entry.filename)}`,
    };
  });

  res.json({
    packageId: 'com.flashdown.app',
    appName: 'FlashDown',
    versionName: '1.0.0',
    versionCode: 1,
    minSdk: 24,
    targetSdk: 36,
    artifacts,
  });
});

androidRouter.get('/download/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!ALLOWLIST.has(filename)) {
    res.status(404).json({ error: 'Artifact not found.' });
    return;
  }

  const fullPath = path.join(getArtifactsDir(), filename);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Android build artifact has not been generated yet.' });
    return;
  }

  const contentType = filename.endsWith('.apk')
    ? 'application/vnd.android.package-archive'
    : 'application/octet-stream';
  res.setHeader('Content-Type', contentType);
  res.download(fullPath, filename);
});
