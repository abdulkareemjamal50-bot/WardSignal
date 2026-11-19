import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import {
  createUser,
  findUserByEmail,
  findUserById,
  updateUserProfile,
  listAllUsersWithMetrics,
  deleteUserAccount,
  logAudit,
  all,
  run,
  get
} from '../db';
import { hashPassword } from '../utils/security';
import { authenticateJwt } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import { UserRole } from '../constants/role';

const router = Router();

// 1. List ALL users (Staff, Admins, and Regular Residents) with impressions & workload metrics (ADMIN ONLY)
router.get(
  '/all',
  authenticateJwt,
  requireRole(UserRole.ADMIN),
  async (_req: Request, res: Response) => {
    try {
      const users = await listAllUsersWithMetrics();
      return res.json({ users });
    } catch (err: any) {
      console.error('List all users error:', err);
      return res.status(500).json({ error: 'Internal server error while fetching all users' });
    }
  }
);

// 2. List municipal officers & staff directory (Staff, Supervisor, Admin)
router.get(
  '/staff',
  authenticateJwt,
  requireRole(UserRole.STAFF, UserRole.SUPERVISOR, UserRole.ADMIN),
  async (_req: Request, res: Response) => {
    try {
      const officers = await all(`
        SELECT u.id, u.email, u.name, u.role, u.avatar, u.phone, u.community, u.bio, u.createdAt,
               sp.id as staffProfileId,
               d.id as departmentId, d.name as departmentName,
               sp.position, sp.employeeCode, sp.isActive,
               (SELECT COUNT(r.id) FROM "Report" r WHERE r.assignedStaffId = sp.id) as assignedCount,
               (SELECT COUNT(r.id) FROM "Report" r WHERE r.assignedStaffId = sp.id AND r.status IN ('RESOLVED', 'CLOSED')) as resolvedCount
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

// 3. Create / Commission new Staff OR Regular Resident User (STRICTLY ADMIN ONLY — Anti-Fraud Enforcement)
const createAccountHandler = async (req: Request, res: Response) => {
  try {
    const { email, password, name, role, departmentId, position, employeeCode, community, phone, avatar, bio } = req.body;
    const authUser = (req as any).user;

    if (!authUser || authUser.role !== UserRole.ADMIN) {
      return res.status(403).json({
        error: 'Anti-Fraud Security Policy: Only System Administrators are authorized to create Staff or User accounts.'
      });
    }

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email address is required' });
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Initial password must be at least 6 characters' });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email address already exists' });
    }

    const validRoles = [
      UserRole.RESIDENT,
      UserRole.STAFF,
      UserRole.SUPERVISOR,
      UserRole.MODERATOR,
      UserRole.ADMIN
    ];
    const assignedRole = validRoles.includes(role) ? role : UserRole.STAFF;

    const passwordHash = hashPassword(password);
    const userId = await createUser({
      email,
      passwordHash,
      role: assignedRole,
      name: name?.trim() || undefined,
      avatar: avatar || undefined,
      phone: phone?.trim() || undefined,
      community: community?.trim() || 'Fix9ja Nigerian Civic Network',
      bio: bio?.trim() || undefined
    });

    // Insert StaffProfile if creating a Staff/Supervisor/Moderator/Admin account
    if (assignedRole !== UserRole.RESIDENT) {
      const profileId = crypto.randomUUID();
      const badgeCode =
        employeeCode?.trim() ||
        `F9J-${assignedRole === 'ADMIN' ? 'ADM' : 'STF'}-${Math.floor(100 + Math.random() * 899)}`;
      await run(
        'INSERT INTO "StaffProfile" (id, userId, departmentId, position, employeeCode, isActive) VALUES (?, ?, ?, ?, ?, 1)',
        [profileId, userId, departmentId || null, position?.trim() || 'Field Operations Officer', badgeCode]
      );
    }

    await logAudit(
      authUser.userId,
      assignedRole === UserRole.RESIDENT ? 'USER_CREATED_BY_ADMIN' : 'STAFF_COMMISSIONED',
      userId,
      JSON.stringify({ email, role: assignedRole, departmentId, commissionedBy: authUser.userId })
    );

    const createdUser = await findUserById(userId);
    return res.status(201).json({
      message: `${assignedRole === UserRole.RESIDENT ? 'Citizen account' : 'Officer credentials'} created successfully by Administrator`,
      user: createdUser
    });
  } catch (err: any) {
    console.error('Admin create account error:', err);
    return res.status(500).json({ error: 'Internal server error while creating account' });
  }
};

router.post('/staff', authenticateJwt, requireRole(UserRole.ADMIN), createAccountHandler);
router.post('/create', authenticateJwt, requireRole(UserRole.ADMIN), createAccountHandler);

// 4. Update user role, department, or designation (STRICTLY ADMIN ONLY)
router.patch(
  '/:id/role',
  authenticateJwt,
  requireRole(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { role, departmentId, position } = req.body;
      const authUser = (req as any).user;

      const validRoles = Object.values(UserRole);
      if (!role || !validRoles.includes(role)) {
        return res.status(400).json({ error: `Valid role required (${validRoles.join(', ')})` });
      }

      const user = await findUserById(id);
      if (!user) {
        return res.status(404).json({ error: 'Account not found' });
      }

      const now = new Date().toISOString();
      await run('UPDATE "User" SET role = ?, updatedAt = ? WHERE id = ?', [role, now, id]);

      if (role !== UserRole.RESIDENT) {
        const existingProfile = await get<{ id: string }>('SELECT id FROM "StaffProfile" WHERE userId = ?', [id]);
        if (existingProfile) {
          if (departmentId !== undefined || position !== undefined) {
            await run(
              'UPDATE "StaffProfile" SET departmentId = COALESCE(?, departmentId), position = COALESCE(?, position) WHERE userId = ?',
              [departmentId || null, position || null, id]
            );
          }
        } else {
          await run(
            'INSERT INTO "StaffProfile" (id, userId, departmentId, position, employeeCode, isActive) VALUES (?, ?, ?, ?, ?, 1)',
            [crypto.randomUUID(), id, departmentId || null, position || 'Field Operations Officer', `WS-STF-${Math.floor(100 + Math.random() * 899)}`]
          );
        }
      }

      await logAudit(authUser.userId, 'ROLE_UPDATED', id, JSON.stringify({ oldRole: user.role, newRole: role }));

      const updated = await findUserById(id);
      return res.json({ message: 'Account role and clearance updated successfully', user: updated });
    } catch (err: any) {
      console.error('Update role error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// 5. Remove / Delete Staff or User account (STRICTLY ADMIN ONLY)
router.delete(
  '/:id',
  authenticateJwt,
  requireRole(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const authUser = (req as any).user;

      if (id === authUser.userId) {
        return res.status(400).json({ error: 'You cannot delete your own active Administrator account.' });
      }

      const targetUser = await findUserById(id);
      if (!targetUser) {
        return res.status(404).json({ error: 'User account not found' });
      }

      await deleteUserAccount(id, authUser.userId);
      await logAudit(
        authUser.userId,
        'USER_REMOVED_BY_ADMIN',
        id,
        JSON.stringify({ removedEmail: targetUser.email, removedRole: targetUser.role, removedName: targetUser.name })
      );

      return res.json({
        message: `Account ${targetUser.email} (${targetUser.role}) has been permanently removed.`
      });
    } catch (err: any) {
      console.error('Delete user error:', err);
      return res.status(500).json({ error: 'Internal server error while removing account' });
    }
  }
);

export default router;
