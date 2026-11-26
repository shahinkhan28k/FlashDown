import { Router } from 'express';
import {
  getAdminOverviewController,
  updateAdminConfigController,
} from '../controllers/adminController.ts';
import { requireAdmin } from '../security/firebaseAuth.ts';

export const adminRouter = Router();

adminRouter.use(requireAdmin);
adminRouter.get('/overview', getAdminOverviewController);
adminRouter.put('/config', updateAdminConfigController);
