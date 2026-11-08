"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../db");
const auth_1 = require("../middleware/auth");
const rbac_1 = require("../middleware/rbac");
const role_1 = require("../constants/role");
const report_1 = require("../constants/report");
const router = (0, express_1.Router)();
// 1. Create a new report (Residents, Staff, Admin)
router.post('/', auth_1.authenticateJwt, async (req, res) => {
    try {
        const authUser = req.user;
        const { title, description, severity, categoryId, latitude, longitude, publicArea, images } = req.body;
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
            report_1.ReportSeverity.LOW,
            report_1.ReportSeverity.MEDIUM,
            report_1.ReportSeverity.HIGH,
            report_1.ReportSeverity.CRITICAL
        ];
        const reportSeverity = validSeverities.includes(severity) ? severity : report_1.ReportSeverity.MEDIUM;
        let latNum = undefined;
        let lngNum = undefined;
        if (latitude !== undefined && longitude !== undefined) {
            latNum = parseFloat(latitude);
            lngNum = parseFloat(longitude);
            if (isNaN(latNum) || isNaN(lngNum)) {
                return res.status(400).json({ error: 'Invalid latitude or longitude numbers' });
            }
        }
        const reportId = await (0, db_1.createReport)({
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
        const createdReport = await (0, db_1.getReportById)(reportId);
        return res.status(201).json({
            message: 'Report submitted successfully',
            report: createdReport
        });
    }
    catch (err) {
        console.error('Create report error:', err);
        return res.status(500).json({ error: 'Internal server error while creating report' });
    }
});
// 2. List reports with filters and pagination
router.get('/', async (req, res) => {
    try {
        const { reporterId, status, categoryId, departmentId, search, limit, offset } = req.query;
        const parsedLimit = limit ? Math.min(Math.max(parseInt(limit, 10), 1), 100) : 50;
        const parsedOffset = offset ? Math.max(parseInt(offset, 10), 0) : 0;
        const result = await (0, db_1.listReports)({
            reporterId: reporterId,
            status: status,
            categoryId: categoryId,
            departmentId: departmentId,
            search: search,
            limit: parsedLimit,
            offset: parsedOffset
        });
        return res.json(result);
    }
    catch (err) {
        console.error('List reports error:', err);
        return res.status(500).json({ error: 'Internal server error while fetching reports' });
    }
});
// 3. Get single report detail
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const report = await (0, db_1.getReportById)(id);
        if (!report) {
            return res.status(404).json({ error: 'Report not found' });
        }
        return res.json({ report });
    }
    catch (err) {
        console.error('Get report error:', err);
        return res.status(500).json({ error: 'Internal server error while retrieving report' });
    }
});
// 4. Update report status (Staff or Admin only)
router.patch('/:id/status', auth_1.authenticateJwt, (0, rbac_1.requireRole)(role_1.UserRole.STAFF, role_1.UserRole.ADMIN), async (req, res) => {
    try {
        const { id } = req.params;
        const { status, note } = req.body;
        const authUser = req.user;
        const validStatuses = Object.values(report_1.ReportStatus);
        if (!status || !validStatuses.includes(status)) {
            return res.status(400).json({ error: `Invalid status. Valid values: ${validStatuses.join(', ')}` });
        }
        const existing = await (0, db_1.getReportById)(id);
        if (!existing) {
            return res.status(404).json({ error: 'Report not found' });
        }
        await (0, db_1.updateReportStatus)({
            reportId: id,
            status,
            changedById: authUser.userId,
            note: note?.trim() || undefined
        });
        const updated = await (0, db_1.getReportById)(id);
        return res.json({
            message: 'Status updated successfully',
            report: updated
        });
    }
    catch (err) {
        console.error('Update status error:', err);
        return res.status(500).json({ error: 'Internal server error while updating status' });
    }
});
// 5. Assign report to Department or Staff (Staff or Admin only)
router.patch('/:id/assign', auth_1.authenticateJwt, (0, rbac_1.requireRole)(role_1.UserRole.STAFF, role_1.UserRole.ADMIN), async (req, res) => {
    try {
        const { id } = req.params;
        const { assignedStaffId, departmentId } = req.body;
        const authUser = req.user;
        const existing = await (0, db_1.getReportById)(id);
        if (!existing) {
            return res.status(404).json({ error: 'Report not found' });
        }
        await (0, db_1.assignReport)({
            reportId: id,
            assignedStaffId,
            departmentId,
            changedById: authUser.userId
        });
        const updated = await (0, db_1.getReportById)(id);
        return res.json({
            message: 'Report assignment updated',
            report: updated
        });
    }
    catch (err) {
        console.error('Assign report error:', err);
        return res.status(500).json({ error: 'Internal server error while assigning report' });
    }
});
// 6. Add internal staff note (Staff or Admin only)
router.post('/:id/notes', auth_1.authenticateJwt, (0, rbac_1.requireRole)(role_1.UserRole.STAFF, role_1.UserRole.ADMIN), async (req, res) => {
    try {
        const { id } = req.params;
        const { content } = req.body;
        const authUser = req.user;
        if (!content || typeof content !== 'string' || content.trim().length === 0) {
            return res.status(400).json({ error: 'Content is required' });
        }
        const noteId = await (0, db_1.addInternalNote)({
            reportId: id,
            authorId: authUser.userId,
            content: content.trim()
        });
        const notes = await (0, db_1.getReportInternalNotes)(id);
        return res.status(201).json({
            message: 'Internal note added',
            noteId,
            notes
        });
    }
    catch (err) {
        console.error('Add internal note error:', err);
        return res.status(500).json({ error: 'Internal server error while adding internal note' });
    }
});
// 7. Get internal staff notes (Staff or Admin only)
router.get('/:id/notes', auth_1.authenticateJwt, (0, rbac_1.requireRole)(role_1.UserRole.STAFF, role_1.UserRole.ADMIN), async (req, res) => {
    try {
        const { id } = req.params;
        const notes = await (0, db_1.getReportInternalNotes)(id);
        return res.json({ notes });
    }
    catch (err) {
        console.error('Get internal notes error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
// 8. Publish public agency response (Staff or Admin only)
router.post('/:id/response', auth_1.authenticateJwt, (0, rbac_1.requireRole)(role_1.UserRole.STAFF, role_1.UserRole.ADMIN), async (req, res) => {
    try {
        const { id } = req.params;
        const { content } = req.body;
        const authUser = req.user;
        if (!content || typeof content !== 'string' || content.trim().length === 0) {
            return res.status(400).json({ error: 'Response content is required' });
        }
        const respId = await (0, db_1.addPublicResponse)({
            reportId: id,
            authorId: authUser.userId,
            content: content.trim()
        });
        const updated = await (0, db_1.getReportById)(id);
        return res.status(201).json({
            message: 'Public response published',
            respId,
            publicResponses: updated?.publicResponses || []
        });
    }
    catch (err) {
        console.error('Publish response error:', err);
        return res.status(500).json({ error: 'Internal server error while publishing response' });
    }
});
exports.default = router;
