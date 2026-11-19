import { Router, Request, Response } from 'express';
import { getCategories, getDepartments, getAgencyStats, getAuditLogs } from '../db';
import { authenticateJwt } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import { UserRole } from '../constants/role';

const router = Router();

router.get('/categories', async (_req: Request, res: Response) => {
  try {
    const categories = await getCategories();
    return res.json({ categories });
  } catch (err: any) {
    console.error('Get categories error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/departments', async (_req: Request, res: Response) => {
  try {
    const departments = await getDepartments();
    return res.json({ departments });
  } catch (err: any) {
    console.error('Get departments error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/stats', async (_req: Request, res: Response) => {
  try {
    const stats = await getAgencyStats();
    return res.json({ stats });
  } catch (err: any) {
    console.error('Get stats error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/audit-logs', authenticateJwt, requireRole(UserRole.ADMIN, UserRole.STAFF), async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
    const offset = req.query.offset ? parseInt(req.query.offset as string, 10) : 0;
    const logs = await getAuditLogs(limit, offset);
    return res.json({ logs });
  } catch (err: any) {
    console.error('Get audit logs error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
