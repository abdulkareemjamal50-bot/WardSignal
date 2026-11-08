"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../db");
const security_1 = require("../utils/security");
const auth_1 = require("../middleware/auth");
const role_1 = require("../constants/role");
const router = (0, express_1.Router)();
router.post('/register', async (req, res) => {
    try {
        const { email, password, name, role } = req.body;
        if (!email || typeof email !== 'string' || !email.includes('@')) {
            return res.status(400).json({ error: 'Valid email is required' });
        }
        if (!password || typeof password !== 'string' || password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters' });
        }
        const existingUser = await (0, db_1.findUserByEmail)(email);
        if (existingUser) {
            return res.status(409).json({ error: 'An account with this email already exists' });
        }
        const assignedRole = role === role_1.UserRole.STAFF || role === role_1.UserRole.ADMIN ? role : role_1.UserRole.RESIDENT;
        const passwordHash = (0, security_1.hashPassword)(password);
        const userId = await (0, db_1.createUser)({
            email,
            passwordHash,
            role: assignedRole,
            name: name?.trim() || undefined
        });
        await (0, db_1.logAudit)(userId, 'USER_REGISTERED', userId, JSON.stringify({ email, role: assignedRole }));
        const token = (0, auth_1.generateToken)({ userId, role: assignedRole });
        const user = await (0, db_1.findUserById)(userId);
        return res.status(201).json({
            message: 'Registration successful',
            token,
            user
        });
    }
    catch (err) {
        console.error('Registration error:', err);
        return res.status(500).json({ error: 'Internal server error during registration' });
    }
});
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }
        const user = await (0, db_1.findUserByEmail)(email);
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        const valid = (0, security_1.verifyPassword)(password, user.passwordHash);
        if (!valid) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        const token = (0, auth_1.generateToken)({ userId: user.id, role: user.role });
        await (0, db_1.logAudit)(user.id, 'USER_LOGIN', user.id);
        return res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                name: user.name,
                createdAt: user.createdAt
            }
        });
    }
    catch (err) {
        console.error('Login error:', err);
        return res.status(500).json({ error: 'Internal server error during login' });
    }
});
router.get('/me', auth_1.authenticateJwt, async (req, res) => {
    try {
        const authUser = req.user;
        const user = await (0, db_1.findUserById)(authUser.userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        return res.json({ user });
    }
    catch (err) {
        console.error('Get me error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
exports.default = router;
