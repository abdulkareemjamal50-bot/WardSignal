// RBAC middleware – checks that the authenticated user has one of the allowed roles
import { Request, Response, NextFunction } from 'express';
import { UserRole } from '../constants/role';

export function requireRole(...allowed: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user) {
      return res.status(401).json({ error: 'Unauthenticated' });
    }
    if (!allowed.includes(user.role as UserRole)) {
      return res.status(403).json({ error: 'Forbidden: insufficient role' });
    }
    next();
  };
}
