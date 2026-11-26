import { Router } from 'express';
import { Readable } from 'stream';
import { providerRegistry } from '../providers/ProviderRegistry.ts';
import { BUILTIN_SAMPLE_PATHS } from '../security/ssrfGuard.ts';
import { telemetryService } from '../services/telemetryService.ts';

export const sampleRouter = Router();

sampleRouter.get('/:filename', async (req, res) => {
  const fullPath = `/api/samples/${req.params.filename}`;
  if (!BUILTIN_SAMPLE_PATHS.has(fullPath)) {
    res.status(404).json({ error: 'Sample media asset not found.' });
    return;
  }

  const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;
  try {
    const result = await providerRegistry.directProvider.getDownloadStream(fullPath, rangeHeader);
    if (!result) {
      res.status(404).json({ error: 'Sample file missing on disk.' });
      return;
    }

    res.status(result.status);
    for (const [k, v] of Object.entries(result.headers)) {
      res.setHeader(k, v);
    }
    if (req.query.download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${req.params.filename}"`);
    }
    telemetryService.recordStream(result.contentLength || 0);

    const nodeStream =
      'pipe' in result.stream ? result.stream : Readable.fromWeb(result.stream as never);
    nodeStream.pipe(res);
  } catch (err) {
    res.status(416).json({ error: err instanceof Error ? err.message : 'Range error.' });
  }
});
