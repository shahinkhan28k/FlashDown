import type { Response } from 'express';
import { runtimeAdminSettings } from '../config/env.ts';
import { providerRegistry } from '../providers/ProviderRegistry.ts';
import type { AuthenticatedRequest } from '../security/firebaseAuth.ts';
import { telemetryService } from '../services/telemetryService.ts';
import { adminConfigUpdateSchema } from '../validators/mediaSchemas.ts';

export function getAdminOverviewController(req: AuthenticatedRequest, res: Response): void {
  res.json({
    adminEmail: req.user?.email,
    telemetry: telemetryService.getSnapshot(),
    providers: providerRegistry.getProviderStatuses(),
    config: { ...runtimeAdminSettings },
  });
}

export function updateAdminConfigController(req: AuthenticatedRequest, res: Response): void {
  const parsed = adminConfigUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid configuration values.',
    });
    return;
  }

  if (typeof parsed.data.maintenanceMode === 'boolean') {
    runtimeAdminSettings.maintenanceMode = parsed.data.maintenanceMode;
  }
  if (typeof parsed.data.rateLimitPerMinute === 'number') {
    runtimeAdminSettings.rateLimitPerMinute = parsed.data.rateLimitPerMinute;
  }
  if (typeof parsed.data.maxFileSizeMb === 'number') {
    runtimeAdminSettings.maxFileSizeMb = parsed.data.maxFileSizeMb;
  }

  res.json({
    updatedBy: req.user?.email,
    config: { ...runtimeAdminSettings },
  });
}
