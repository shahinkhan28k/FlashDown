import express from 'express';
import http from 'http';
import path from 'path';
import { envConfig } from './server/config/env.ts';
import { apiErrorHandler } from './server/middleware/errorHandler.ts';
import { apiRateLimiter } from './server/middleware/rateLimiter.ts';
import { adminRouter } from './server/routes/adminRoutes.ts';
import { androidRouter } from './server/routes/androidRoutes.ts';
import { mediaRouter } from './server/routes/mediaRoutes.ts';
import { sampleRouter } from './server/routes/sampleRoutes.ts';

async function createServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (
      origin &&
      /^(https?:\/\/localhost(:\d+)?|capacitor:\/\/localhost|https:\/\/ais-(dev|pre)-[a-z0-9-]+\.run\.app)$/i.test(
        origin
      )
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Range');
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Range, Content-Length, Accept-Ranges, Content-Disposition'
      );
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '64kb' }));
  app.use('/api', apiRateLimiter);
  app.use('/api/samples', sampleRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/android', androidRouter);
  app.use('/api', mediaRouter);
  app.use('/api', apiErrorHandler);

  if (envConfig.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        port: envConfig.port,
        allowedHosts: true,
        hmr: !hmrDisabled,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(envConfig.port, '0.0.0.0', () => {
    console.log(`FlashDown server listening on http://0.0.0.0:${envConfig.port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start FlashDown server:', err);
  process.exit(1);
});
