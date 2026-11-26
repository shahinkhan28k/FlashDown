import type { NextFunction, Request, Response } from 'express';
import { telemetryService } from '../services/telemetryService.ts';

export function apiErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const message = err instanceof Error ? err.message : 'Unexpected server error.';
  telemetryService.recordError(req.path, 'INTERNAL_ERROR', message);
  if (res.headersSent) {
    return;
  }
  res.status(500).json({
    error: message,
  });
}
