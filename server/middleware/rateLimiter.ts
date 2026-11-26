import rateLimit from 'express-rate-limit';
import { runtimeAdminSettings } from '../config/env.ts';

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: () => runtimeAdminSettings.rateLimitPerMinute,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please wait a moment and try again.',
  },
});
