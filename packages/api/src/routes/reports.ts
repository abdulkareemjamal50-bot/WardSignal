import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import {
  createReport,
  getReportById,
  listReports,
  findSimilarAreaReports,
  updateReportStatus,
  assignReport,
  addInternalNote,
  getReportInternalNotes,
  addPublicResponse,
  addReportComment,
  getReportComments,
  deleteReportComment,
  toggleReportReaction,
  getLiveBroadcastAlerts,
  joinLiveRoom,
  getLiveRoomState,
  updateLiveRoomFrame,
  updateReportLiveMedia,
  deleteReport,
  findUserById
} from '../db';
import { authenticateJwt, AuthPayload } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import { UserRole } from '../constants/role';
import { ReportSeverity, ReportStatus } from '../constants/report';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'wardsignal-secret';

function getOptionalAuthUser(req: Request): AuthPayload | null {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(authHeader.split(' ')[1], JWT_SECRET) as AuthPayload;
  } catch {
    return null;
  }
}

// 1. Create a new report (Residents, Staff, Admin) - supports photos, 5-min video, voice note, and live broadcast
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
      images,
      videoUrl,
      audioUrl,
      isLive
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
    const reportSeverity = validSeverities.includes(severity) ? severity : (isLive ? ReportSeverity.CRITICAL : ReportSeverity.MEDIUM);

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
      images: Array.isArray(images) ? images : [],
      videoUrl: typeof videoUrl === 'string' && videoUrl.trim() ? videoUrl.trim() : undefined,
      audioUrl: typeof audioUrl === 'string' && audioUrl.trim() ? audioUrl.trim() : undefined,
      isLive: Boolean(isLive)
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

// 2b. Check if same incident / area was already reported before & whether field work has begun
router.get('/check-area', async (req: Request, res: Response) => {
  try {
    const { categoryId, publicArea, title, latitude, longitude } = req.query;
    const latNum = latitude ? parseFloat(latitude as string) : undefined;
    const lngNum = longitude ? parseFloat(longitude as string) : undefined;

    const matches = await findSimilarAreaReports({
      categoryId: categoryId as string | undefined,
      publicArea: publicArea as string | undefined,
      title: title as string | undefined,
      latitude: latNum && !isNaN(latNum) ? latNum : undefined,
      longitude: lngNum && !isNaN(lngNum) ? lngNum : undefined
    });

    return res.json({
      alreadyReported: matches.length > 0,
      count: matches.length,
      matches
    });
  } catch (err: any) {
    console.error('Check area reports error:', err);
    return res.status(500).json({ error: 'Internal server error while checking area incidents' });
  }
});

// 2c. Get active live broadcast alerts (for Staff & Admin real-time notification banner & Resident Live Stories)
router.get('/live-alerts', async (_req: Request, res: Response) => {
  try {
    const alerts = await getLiveBroadcastAlerts();
    return res.json({ alerts, count: alerts.length });
  } catch (err: any) {
    console.error('Get live alerts error:', err);
    return res.status(500).json({ error: 'Internal server error while fetching live alerts' });
  }
});

// 2d. Join an active Instagram-style Live Broadcast Room (Residents & Staff)
router.post('/:id/live-join', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { viewerName, viewerAvatar, guestId } = req.body;
    const authUser = getOptionalAuthUser(req);

    let resolvedViewerId = guestId || 'guest-' + Math.random().toString(36).slice(2, 8);
    let resolvedViewerName = viewerName?.trim() || 'Community Neighbor';
    let resolvedViewerAvatar = viewerAvatar || undefined;
    let resolvedRole = 'RESIDENT';

    if (authUser?.userId) {
      resolvedViewerId = authUser.userId;
      resolvedRole = authUser.role || 'RESIDENT';
      const dbUser: any = await findUserById(authUser.userId);
      if (dbUser) {
        resolvedViewerName = dbUser.name || dbUser.email.split('@')[0];
        resolvedViewerAvatar = dbUser.avatar || resolvedViewerAvatar;
      }
    }

    const state = await joinLiveRoom({
      reportId: id,
      viewerId: resolvedViewerId,
      viewerName: resolvedViewerName,
      viewerAvatar: resolvedViewerAvatar,
      viewerRole: resolvedRole
    });

    if (!state) {
      return res.status(404).json({ error: 'Live broadcast not found' });
    }

    return res.json(state);
  } catch (err: any) {
    console.error('Join live room error:', err);
    return res.status(500).json({ error: 'Internal server error while joining live broadcast' });
  }
});

// 2e. Poll real-time Live Broadcast Room state (viewers, live comments, hearts, live frame)
router.get('/:id/live-state', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const state = await getLiveRoomState(id);
    if (!state) {
      return res.status(404).json({ error: 'Live broadcast not found' });
    }
    return res.json(state);
  } catch (err: any) {
    console.error('Get live room state error:', err);
    return res.status(500).json({ error: 'Internal server error while fetching live room state' });
  }
});

// 2f. Push real-time camera frame / update live media during or at end of live broadcast
router.post('/:id/live-frame', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { frameDataUrl } = req.body;
    if (frameDataUrl && typeof frameDataUrl === 'string') {
      await updateLiveRoomFrame(id, frameDataUrl);
    }
    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to update live frame' });
  }
});

router.patch('/:id/live-media', authenticateJwt, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { videoUrl, images, title, description } = req.body;
    const updated = await updateReportLiveMedia({
      reportId: id,
      videoUrl,
      images: Array.isArray(images) ? images : undefined,
      title,
      description
    });
    return res.json({ message: 'Live broadcast media updated', report: updated });
  } catch (err: any) {
    console.error('Update live media error:', err);
    return res.status(500).json({ error: 'Failed to update live broadcast media' });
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

// 3b. Get comments on a report (Public)
router.get('/:id/comments', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const comments = await getReportComments(id);
    return res.json({ comments });
  } catch (err: any) {
    console.error('Get comments error:', err);
    return res.status(500).json({ error: 'Internal server error while fetching comments' });
  }
});

// 3c. Add a comment to a report (Authenticated users or Public community neighbors)
router.post('/:id/comments', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { content, userName, guestId } = req.body;
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'Comment text is required' });
    }

    const report = await getReportById(id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }

    const authUser = getOptionalAuthUser(req);
    let resolvedUserId = guestId || 'neighbor-guest';
    let resolvedUserName = userName?.trim() || 'Community Neighbor';
    let resolvedAvatar: string | undefined = undefined;

    if (authUser?.userId) {
      resolvedUserId = authUser.userId;
      const dbUser: any = await findUserById(authUser.userId);
      if (dbUser) {
        resolvedUserName = dbUser.name || dbUser.email.split('@')[0];
        resolvedAvatar = dbUser.avatar || undefined;
      }
    }

    const comment = await addReportComment({
      reportId: id,
      userId: resolvedUserId,
      userName: resolvedUserName,
      userAvatar: resolvedAvatar,
      content: content.trim()
    });

    const comments = await getReportComments(id);
    return res.status(201).json({
      message: 'Comment posted',
      comment,
      comments,
      commentsCount: comments.length
    });
  } catch (err: any) {
    console.error('Post comment error:', err);
    return res.status(500).json({ error: 'Internal server error while posting comment' });
  }
});

// 3c-2. Delete a comment on a report (Owner or Staff/Admin)
router.delete('/:id/comments/:commentId', authenticateJwt, async (req: Request, res: Response) => {
  try {
    const { id, commentId } = req.params;
    const authUser = (req as any).user;
    await deleteReportComment(commentId, authUser?.userId, authUser?.role);
    const comments = await getReportComments(id);
    return res.json({
      message: 'Comment deleted successfully',
      comments,
      commentsCount: comments.length
    });
  } catch (err: any) {
    if (err.message?.includes('Unauthorized')) {
      return res.status(403).json({ error: 'You are not authorized to delete this comment' });
    }
    console.error('Delete comment error:', err);
    return res.status(500).json({ error: 'Failed to delete comment' });
  }
});

// 3d. React / Like a report (❤️, 🙏, 🔥, 👏, 😢)
router.post('/:id/react', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { reactionType = '❤️', guestId } = req.body;

    const report = await getReportById(id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }

    const authUser = getOptionalAuthUser(req);
    const resolvedUserId = authUser?.userId || guestId || 'neighbor-guest';

    const result = await toggleReportReaction({
      reportId: id,
      userId: resolvedUserId,
      reactionType
    });

    return res.json(result);
  } catch (err: any) {
    console.error('React report error:', err);
    return res.status(500).json({ error: 'Internal server error while reacting to report' });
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

// 12. Delete Report (Creator or Staff/Admin/Moderator)
router.delete(
  '/:id',
  authenticateJwt,
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const authUser = (req as any).user;

      if (!authUser) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const deleted = await deleteReport(id, authUser.userId, authUser.role);
      if (!deleted) {
        return res.status(404).json({ error: 'Report not found' });
      }

      return res.json({
        message: 'Report deleted successfully',
        reportId: id
      });
    } catch (err: any) {
      if (err.message?.includes('Unauthorized')) {
        return res.status(403).json({ error: 'You are not authorized to delete this report' });
      }
      console.error('Delete report error:', err);
      return res.status(500).json({ error: 'Failed to delete report' });
    }
  }
);

export default router;
