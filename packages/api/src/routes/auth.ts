import { Router, Request, Response } from 'express';
import { createUser, findUserByEmail, findUserById, logAudit, run } from '../db';
import { hashPassword, verifyPassword } from '../utils/security';
import { generateToken, authenticateJwt } from '../middleware/auth';
import { UserRole } from '../constants/role';

const router = Router();

// Public citizen registration — strictly assigns RESIDENT role
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, password, name } = req.body;

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const assignedRole = UserRole.RESIDENT; // Strictly RESIDENT for public registration
    const passwordHash = hashPassword(password);
    const userId = await createUser({
      email,
      passwordHash,
      role: assignedRole,
      name: name?.trim() || undefined
    });

    await logAudit(userId, 'USER_REGISTERED', userId, JSON.stringify({ email, role: assignedRole }));

    const token = generateToken({ userId, role: assignedRole });
    const user = await findUserById(userId);

    return res.status(201).json({
      message: 'Registration successful',
      token,
      user
    });
  } catch (err: any) {
    console.error('Registration error:', err);
    return res.status(500).json({ error: 'Internal server error during registration' });
  }
});

// Sign in (Both citizen and staff/admin, role returned in payload)
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = verifyPassword(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = generateToken({ userId: user.id, role: user.role });
    await logAudit(user.id, 'USER_LOGIN', user.id);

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
  } catch (err: any) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Internal server error during login' });
  }
});

// Get current authenticated user session
router.get('/me', authenticateJwt, async (req: Request, res: Response) => {
  try {
    const authUser = (req as any).user;
    const user = await findUserById(authUser.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ user });
  } catch (err: any) {
    console.error('Get me error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Password recovery link request
router.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const user = await findUserByEmail(email);
    if (user) {
      await logAudit(user.id, 'PASSWORD_RESET_REQUESTED', user.id);
    }

    // Always respond with success to prevent user enumeration
    return res.json({
      message: 'If an account exists for this email address, password recovery instructions have been dispatched.'
    });
  } catch (err: any) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Password reset execution
router.post('/reset-password', async (req: Request, res: Response) => {
  try {
    const { email, newPassword } = req.body;
    if (!email || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Valid email and password (minimum 6 chars) are required' });
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return res.status(404).json({ error: 'Account not found' });
    }

    const newHash = hashPassword(newPassword);
    const now = new Date().toISOString();
    await run('UPDATE "User" SET passwordHash = ?, updatedAt = ? WHERE id = ?', [newHash, now, user.id]);
    await logAudit(user.id, 'PASSWORD_RESET_COMPLETED', user.id);

    return res.json({ message: 'Password reset completed successfully. You may now sign in.' });
  } catch (err: any) {
    console.error('Reset password error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
