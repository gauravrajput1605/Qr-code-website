import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { db } from '../db/index.js';

export function isAdminUser(user) {
  return user?.role === 'admin' || user?.role === 'superadmin';
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function requireAuth(req, res, next) {
  try {
    let token = req.cookies?.agri_qr_token;
    const authHeader = req.headers.authorization;
    if (!token && authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await db.get(
      'SELECT id, name, email, role, is_active, created_at FROM admin_users WHERE id = ?',
      [payload.sub]
    );

    if (!user) {
      return res.status(401).json({ error: 'Session invalid or user no longer exists.' });
    }
    if (Number(user.is_active) === 0) {
      return res.status(403).json({ error: 'Your account has been suspended by the administrator.' });
    }

    req.user = user;
    req.admin = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
}

export function requireAdmin(req, res, next) {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Administrator access required.' });
  }
  return next();
}
