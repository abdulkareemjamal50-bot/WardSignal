"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../db");
const auth_1 = require("../middleware/auth");
const rbac_1 = require("../middleware/rbac");
const role_1 = require("../constants/role");
const router = (0, express_1.Router)();
router.get('/categories', async (_req, res) => {
    try {
        const categories = await (0, db_1.getCategories)();
        return res.json({ categories });
    }
    catch (err) {
        console.error('Get categories error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
router.get('/departments', async (_req, res) => {
    try {
        const departments = await (0, db_1.getDepartments)();
        return res.json({ departments });
    }
    catch (err) {
        console.error('Get departments error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
router.get('/stats', async (_req, res) => {
    try {
        const stats = await (0, db_1.getAgencyStats)();
        return res.json({ stats });
    }
    catch (err) {
        console.error('Get stats error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
router.get('/audit-logs', auth_1.authenticateJwt, (0, rbac_1.requireRole)(role_1.UserRole.ADMIN, role_1.UserRole.STAFF), async (req, res) => {
    try {
        const limit = req.query.limit ? parseInt(req.query.limit, 10) : 50;
        const offset = req.query.offset ? parseInt(req.query.offset, 10) : 0;
        const logs = await (0, db_1.getAuditLogs)(limit, offset);
        return res.json({ logs });
    }
    catch (err) {
        console.error('Get audit logs error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
exports.default = router;
