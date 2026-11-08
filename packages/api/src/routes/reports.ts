import { Router, Request, Response } from 'express';
import {
  createReport,
  getReportById,
  listReports,
  updateReportStatus,
  assignReport,
  addInternalNote,
  getReportInternalNotes,
  addPublicResponse
} from '../db';
import { authenticateJwt } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import { UserRole } from '../constants/role';
import { ReportSeverity, ReportStatus } from '../constants/report';

const router = Router();

// 1. Create a new report (Residents, Staff, Admin)
router.post('/', authenticateJwt, async (req: Request, res: Response) => {
  try {
    const authUser = (req as any).user;
    const {
      title,
      description,
      severity,
      categoryId,
      latitude,
      longitude,
      publicArea,
      images
    } = req.body;

    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({ error: 'Title is required' });
    }
    if (!description || typeof description !== 'string' || description.trim().length === 0) {
      return res.status(400).json({ error: 'Description is required' });
    }
    if (!categoryId || typeof categoryId !== 'string') {
      return res.status(400).json({ error: 'Category is required' });
    }

    const validSeverities = [
      ReportSeverity.LOW,
      ReportSeverity.MEDIUM,
      ReportSeverity.HIGH,
      ReportSeverity.CRITICAL
    ];
    const reportSeverity = validSeverities.includes(severity) ? severity : ReportSeverity.MEDIUM;

    let latNum: number | undefined = undefined;
    let lngNum: number | undefined = undefined;
    if (latitude !== undefined && longitude !== undefined) {
      latNum = parseFloat(latitude);
      lngNum = parseFloat(longitude);
      if (isNaN(latNum) || isNaN(lngNum)) {
        return res.status(400).json({ error: 'Invalid latitude or longitude numbers' });
      }
    }

    const reportId = await createReport({
      title: title.trim(),
      description: description.trim(),
      severity: reportSeverity,
      reporterId: authUser.userId,
      categoryId,
      latitude: latNum,
      longitude: lngNum,
      publicArea: publicArea?.trim() || undefined,
      images: Array.isArray(images) ? images : []
    });

    const createdReport = await getReportById(reportId);
    return res.status(201).json({
      message: 'Report submitted successfully',
      report: createdReport
    });
  } catch (err: any) {
    console.error('Create report error:', err);
    return res.status(500).json({ error: 'Internal server error while creating report' });
  }
});

// 2. List reports with filters and pagination
router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      reporterId,
      status,
      categoryId,
      departmentId,
      search,
      limit,
      offset
    } = req.query;

    const parsedLimit = limit ? Math.min(Math.max(parseInt(limit as string, 10), 1), 100) : 50;
    const parsedOffset = offset ? Math.max(parseInt(offset as string, 10), 0) : 0;

    const result = await listReports({
      reporterId: reporterId as string | undefined,
      status: status as string | undefined,
      categoryId: categoryId as string | undefined,
      departmentId: departmentId as string | undefined,
      search: search as string | undefined,
      limit: parsedLimit,
      offset: parsedOffset
    });

    return res.json(result);
  } catch (err: any) {
    console.error('List reports error:', err);
    return res.status(500).json({ error: 'Internal server error while fetching reports' });
  }
});

// 3. Get single report detail
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const report = await getReportById(id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }
    return res.json({ report });
  } catch (err: any) {
    console.error('Get report error:', err);
    return res.status(500).json({ error: 'Internal server error while retrieving report' });
  }
});

// 4. Update report status (Staff or Admin only)
router.patch(
  '/:id/status',
  authenticateJwt,
  requireRole(UserRole.STAFF, UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { status, note } = req.body;
      const authUser = (req as any).user;

      const validStatuses = Object.values(ReportStatus);
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Valid values: ${validStatuses.join(', ')}` });
      }

      const existing = await getReportById(id);
      if (!existing) {
        return res.status(404).json({ error: 'Report not found' });
      }

      await updateReportStatus({
        reportId: id,
        status,
        changedById: authUser.userId,
        note: note?.trim() || undefined
      });

      const updated = await getReportById(id);
      return res.json({
        message: 'Status updated successfully',
        report: updated
      });
    } catch (err: any) {
      console.error('Update status error:', err);
      return res.status(500).json({ error: 'Internal server error while updating status' });
    }
  }
);

// 5. Assign report to Department or Staff (Staff or Admin only)
router.patch(
  '/:id/assign',
  authenticateJwt,
  requireRole(UserRole.STAFF, UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { assignedStaffId, departmentId } = req.body;
      const authUser = (req as any).user;

      const existing = await getReportById(id);
      if (!existing) {
        return res.status(404).json({ error: 'Report not found' });
      }

      await assignReport({
        reportId: id,
        assignedStaffId,
        departmentId,
        changedById: authUser.userId
      });

      const updated = await getReportById(id);
      return res.json({
        message: 'Report assignment updated',
        report: updated
      });
    } catch (err: any) {
      console.error('Assign report error:', err);
      return res.status(500).json({ error: 'Internal server error while assigning report' });
    }
  }
);

// 6. Add internal staff note (Staff or Admin only)
router.post(
  '/:id/notes',
  authenticateJwt,
  requireRole(UserRole.STAFF, UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { content } = req.body;
      const authUser = (req as any).user;

      if (!content || typeof content !== 'string' || content.trim().length === 0) {
        return res.status(400).json({ error: 'Content is required' });
      }

      const noteId = await addInternalNote({
        reportId: id,
        authorId: authUser.userId,
        content: content.trim()
      });

      const notes = await getReportInternalNotes(id);
      return res.status(201).json({
        message: 'Internal note added',
        noteId,
        notes
      });
    } catch (err: any) {
      console.error('Add internal note error:', err);
      return res.status(500).json({ error: 'Internal server error while adding internal note' });
    }
  }
);

// 7. Get internal staff notes (Staff or Admin only)
router.get(
  '/:id/notes',
  authenticateJwt,
  requireRole(UserRole.STAFF, UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const notes = await getReportInternalNotes(id);
      return res.json({ notes });
    } catch (err: any) {
      console.error('Get internal notes error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// 8. Publish public agency response (Staff or Admin only)
router.post(
  '/:id/response',
  authenticateJwt,
  requireRole(UserRole.STAFF, UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { content } = req.body;
      const authUser = (req as any).user;

      if (!content || typeof content !== 'string' || content.trim().length === 0) {
        return res.status(400).json({ error: 'Response content is required' });
      }

      const respId = await addPublicResponse({
        reportId: id,
        authorId: authUser.userId,
        content: content.trim()
      });

      const updated = await getReportById(id);
      return res.status(201).json({
        message: 'Public response published',
        respId,
        publicResponses: updated?.publicResponses || []
      });
    } catch (err: any) {
      console.error('Publish response error:', err);
      return res.status(500).json({ error: 'Internal server error while publishing response' });
    }
  }
);

// 9. Community Support / Upvote Signal (Citizens, Staff, Admin)
router.post(
  '/:id/support',
  authenticateJwt,
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const authUser = (req as any).user;

      const report = await getReportById(id);
      if (!report) {
        return res.status(404).json({ error: 'Report not found' });
      }

      const { logAudit } = await import('../db');
      await logAudit(authUser.userId, 'REPORT_SUPPORTED', id, JSON.stringify({ userId: authUser.userId }));

      return res.json({
        message: 'Community support recorded',
        reportId: id
      });
    } catch (err: any) {
      console.error('Support report error:', err);
      return res.status(500).json({ error: 'Internal server error while recording support' });
    }
  }
);

// 10. Merge Duplicate Report into Primary Incident (Staff, Supervisor, Admin)
router.post(
  '/:id/merge',
  authenticateJwt,
  requireRole(UserRole.STAFF, UserRole.SUPERVISOR, UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { targetReportId } = req.body;
      const authUser = (req as any).user;

      if (!targetReportId) {
        return res.status(400).json({ error: 'targetReportId is required' });
      }

      const sourceReport = await getReportById(id);
      const targetReport = await getReportById(targetReportId);
      if (!sourceReport || !targetReport) {
        return res.status(404).json({ error: 'Source or Target report not found' });
      }

      await updateReportStatus({
        reportId: id,
        status: ReportStatus.CLOSED,
        changedById: authUser.userId,
        note: `Consolidated as duplicate into Primary Incident #${targetReportId.slice(0, 8)}`
      });

      const { logAudit } = await import('../db');
      await logAudit(authUser.userId, 'REPORT_MERGED', id, JSON.stringify({ targetReportId, mergedBy: authUser.userId }));

      return res.json({
        message: `Report #${id.slice(0, 8)} consolidated into #${targetReportId.slice(0, 8)}`,
        sourceReportId: id,
        targetReportId
      });
    } catch (err: any) {
      console.error('Merge report error:', err);
      return res.status(500).json({ error: 'Internal server error while merging reports' });
    }
  }
);

// 11. Flag Report for Moderation (Spam / Inappropriate Content)
router.post(
  '/:id/flag',
  authenticateJwt,
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const authUser = (req as any).user;

      const report = await getReportById(id);
      if (!report) {
        return res.status(404).json({ error: 'Report not found' });
      }

      const { logAudit } = await import('../db');
      await logAudit(authUser.userId, 'REPORT_FLAGGED', id, JSON.stringify({ reason: reason?.trim() || 'Inappropriate content or spam' }));

      return res.json({
        message: 'Report flagged for moderation review',
        reportId: id
      });
    } catch (err: any) {
      console.error('Flag report error:', err);
      return res.status(500).json({ error: 'Internal server error while flagging report' });
    }
  }
);

export default router;
