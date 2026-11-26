import { z } from 'zod';

export const inspectMediaSchema = z.object({
  url: z.string().trim().min(1, 'Please enter a media URL.').max(2048, 'URL is too long.'),
});

export const streamMediaQuerySchema = z.object({
  url: z.string().trim().min(1, 'Missing URL parameter.').max(2048),
  filename: z.string().trim().max(120).optional(),
  download: z.enum(['0', '1']).optional(),
});

export const youtubeSearchSchema = z.object({
  q: z.string().trim().min(1, 'Enter a search query.').max(120),
});

export const adminConfigUpdateSchema = z.object({
  maintenanceMode: z.boolean().optional(),
  rateLimitPerMinute: z.number().int().min(5).max(1000).optional(),
  maxFileSizeMb: z.number().int().min(10).max(2048).optional(),
});
