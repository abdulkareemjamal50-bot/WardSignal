import { Router, Request, Response } from 'express';
import { createUser, findUserByEmail, findUserById, logAudit, all, run } from '../db';
import { hashPassword } from '../utils/security';
import { authenticateJwt } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import { UserRole } from '../constants/role';

const router = Router();

// 1. List municipal officers & staff directory (Staff, Supervisor, Admin only)
router.get(
  '/staff',
  authenticateJwt,
  requireRole(UserRole.STAFF, UserRole.SUPERVISOR, UserRole.ADMIN),
  async (_req: Request, res: Response) => {
    try {
      const officers = await all(`
        SELECT u.id, u.email, u.name, u.role, u.createdAt,
               d.id as departmentId, d.name as departmentName,
               sp.position, sp.employeeCode
        FROM "User" u
        LEFT JOIN "StaffProfile" sp ON u.id = sp.userId
        LEFT JOIN "Department" d ON sp.departmentId = d.id
        WHERE u.role IN ('STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN')
        ORDER BY u.createdAt DESC
      `);

      return res.json({ staff: officers });
    } catch (err: any) {
      console.error('List staff error:', err);
      return res.status(500).json({ error: 'Internal server error while fetching staff' });
    }
  }
);

// 2. Commission/Create new municipal staff member (ADMIN only)
router.post(
  '/staff',
  authenticateJwt,
  requireRole(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { email, password, name, role, departmentId, position } = req.body;
      const authUser = (req as any).user;

      if (!email || typeof email !== 'string' || !email.includes('@')) {
        return res.status(400).json({ error: 'Valid official email is required' });
      }
      if (!password || typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ error: 'Initial password must be at least 6 characters' });
      }

      const existing = await findUserByEmail(email);
      if (existing) {
        return res.status(409).json({ error: 'An officer account with this email already exists' });
      }

      const validRoles = [UserRole.STAFF, UserRole.SUPERVISOR, UserRole.MODERATOR, UserRole.ADMIN];
      const assignedRole = validRoles.includes(role) ? role : UserRole.STAFF;

      const passwordHash = hashPassword(password);
      const userId = await createUser({
        email,
        passwordHash,
        role: assignedRole,
        name: name?.trim() || undefined
      });

      // Insert staff profile if department or position specified
      if (departmentId || position) {
        const crypto = require('crypto');
        const profileId = crypto.randomUUID();
        await run(
          'INSERT INTO "StaffProfile" (id, userId, departmentId, position) VALUES (?, ?, ?, ?)',
          [profileId, userId, departmentId || null, position?.trim() || null]
        );
      }

      await logAudit(
        authUser.userId,
        'STAFF_COMMISSIONED',
        userId,
        JSON.stringify({ email, role: assignedRole, departmentId, commissionedBy: authUser.userId })
      );

      const createdUser = await findUserById(userId);
      return res.status(201).json({
        message: 'Officer commissioned successfully',
        user: createdUser
      });
    } catch (err: any) {
      console.error('Create staff error:', err);
      return res.status(500).json({ error: 'Internal server error while commissioning officer' });
    }
  }
);

// 3. Update staff member role or status (ADMIN only)
router.patch(
  '/:id/role',
  authenticateJwt,
  requireRole(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { role } = req.body;
      const authUser = (req as any).user;

      const validRoles = Object.values(UserRole);
      if (!role || !validRoles.includes(role)) {
        return res.status(400).json({ error: `Valid role required (${validRoles.join(', ')})` });
      }

      const user = await findUserById(id);
      if (!user) {
        return res.status(404).json({ error: 'Officer not found' });
      }

      const now = new Date().toISOString();
      await run('UPDATE "User" SET role = ?, updatedAt = ? WHERE id = ?', [role, now, id]);
      await logAudit(authUser.userId, 'ROLE_UPDATED', id, JSON.stringify({ oldRole: user.role, newRole: role }));

      const updated = await findUserById(id);
      return res.json({ message: 'Role updated successfully', user: updated });
    } catch (err: any) {
      console.error('Update role error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

export default router;
