import type { Request, Response } from 'express';
import { Readable } from 'stream';
import { envConfig, runtimeAdminSettings } from '../config/env.ts';
import { providerRegistry } from '../providers/ProviderRegistry.ts';
import { sanitizeFilename } from '../security/ssrfGuard.ts';
import { telemetryService } from '../services/telemetryService.ts';
import {
  inspectMediaSchema,
  streamMediaQuerySchema,
  youtubeSearchSchema,
} from '../validators/mediaSchemas.ts';

export async function inspectMediaController(req: Request, res: Response): Promise<void> {
  if (runtimeAdminSettings.maintenanceMode) {
    res.status(503).json({ error: 'FlashDown is currently in maintenance mode. Please try again shortly.' });
    return;
  }

  const parsed = inspectMediaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid media URL payload.',
    });
    return;
  }

  const clientId = req.ip || 'anonymous';
  telemetryService.recordSession(clientId);

  try {
    const result = await providerRegistry.inspectUrl(parsed.data.url);
    telemetryService.recordInspection(result.platform);
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to inspect URL.';
    telemetryService.recordError('/api/media/inspect', 'INSPECT_FAILED', msg);
    res.status(422).json({ error: msg });
  }
}

export async function streamMediaController(req: Request, res: Response): Promise<void> {
  if (runtimeAdminSettings.maintenanceMode) {
    res.status(503).json({ error: 'Service temporarily paused for maintenance.' });
    return;
  }

  const parsed = streamMediaQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid stream request parameters.',
    });
    return;
  }

  const { url, filename, download } = parsed.data;
  const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;

  try {
    const streamResult = await providerRegistry.directProvider.getDownloadStream(url, rangeHeader);
    if (!streamResult) {
      res.status(404).json({ error: 'Permitted media stream not found.' });
      return;
    }

    const safeName = sanitizeFilename(filename || 'flashdown_media', 'mp4');
    res.status(streamResult.status);
    for (const [k, v] of Object.entries(streamResult.headers)) {
      res.setHeader(k, v);
    }
    if (download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');

    telemetryService.recordStream(streamResult.contentLength || 0);

    const nodeStream =
      'pipe' in streamResult.stream
        ? streamResult.stream
        : Readable.fromWeb(streamResult.stream as never);

    req.on('close', () => {
      if ('destroy' in nodeStream && typeof nodeStream.destroy === 'function') {
        nodeStream.destroy();
      }
    });

    nodeStream.on('error', (streamErr) => {
      telemetryService.recordError('/api/media/stream', 'STREAM_PIPE_ERROR', streamErr.message);
      if (!res.headersSent) {
        res.status(502).json({ error: 'Stream interrupted by upstream source.' });
      } else {
        res.end();
      }
    });

    nodeStream.pipe(res);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Download stream failed.';
    telemetryService.recordError('/api/media/stream', 'STREAM_ERROR', msg);
    if (!res.headersSent) {
      res.status(400).json({ error: msg });
    }
  }
}

export async function youtubeSearchController(req: Request, res: Response): Promise<void> {
  const parsed = youtubeSearchSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid search query.' });
    return;
  }

  const apiKey = envConfig.providers.youtubeApiKey;
  if (!apiKey) {
    res.json({
      configured: false,
      items: [],
      setupMessage:
        'YOUTUBE_API_KEY is not configured on the server. Paste any YouTube video URL in Search to load official oEmbed metadata and embedded playback, or add YOUTUBE_API_KEY in server environment variables to enable keyword search.',
    });
    return;
  }

  try {
    const endpoint = new URL('https://www.googleapis.com/youtube/v3/search');
    endpoint.searchParams.set('part', 'snippet');
    endpoint.searchParams.set('type', 'video');
    endpoint.searchParams.set('maxResults', '12');
    endpoint.searchParams.set('q', parsed.data.q);
    endpoint.searchParams.set('key', apiKey);

    const ytResp = await fetch(endpoint.toString(), {
      signal: AbortSignal.timeout(7000),
    });
    if (!ytResp.ok) {
      res.status(502).json({ error: `YouTube Data API error (HTTP ${ytResp.status}).` });
      return;
    }

    const data = (await ytResp.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          channelTitle?: string;
          publishedAt?: string;
          thumbnails?: { medium?: { url?: string }; high?: { url?: string } };
        };
      }>;
    };

    const items = (data.items || [])
      .filter((item) => item.id?.videoId)
      .map((item) => ({
        videoId: item.id!.videoId!,
        title: item.snippet?.title || 'YouTube Video',
        channelTitle: item.snippet?.channelTitle || 'YouTube',
        publishedAt: item.snippet?.publishedAt || '',
        thumbnailUrl:
          item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || '',
        watchUrl: `https://www.youtube.com/watch?v=${item.id!.videoId!}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${item.id!.videoId!}`,
      }));

    res.json({ configured: true, items });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'YouTube search failed.';
    telemetryService.recordError('/api/youtube/search', 'YT_SEARCH_ERROR', msg);
    res.status(502).json({ error: msg });
  }
}

export function healthCheckController(_req: Request, res: Response): void {
  res.json({
    status: runtimeAdminSettings.maintenanceMode ? 'maintenance' : 'ok',
    timestamp: new Date().toISOString(),
    providers: providerRegistry.getProviderStatuses(),
  });
}
