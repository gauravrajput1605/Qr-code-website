import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db/index.js';
import { env } from '../config/env.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required (min 2 characters).'),
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

function setAuthCookie(req, res, token) {
  res.cookie('agri_qr_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https'),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.get('SELECT id FROM admin_users WHERE LOWER(email) = ?', [email]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const insertRes = await db.run(
      'INSERT INTO admin_users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [parsed.data.name.trim(), email, passwordHash, 'customer']
    );

    const user = await db.get(
      'SELECT id, name, email, role, created_at FROM admin_users WHERE id = ?',
      [insertRes.lastInsertId]
    );

    const token = signAuthToken(user);
    setAuthCookie(req, res, token);

    return res.status(201).json({ token, user });
  } catch (err) {
    return next(err);
  }
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please provide a valid email and password.' });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const admin = await db.get('SELECT * FROM admin_users WHERE LOWER(TRIM(email)) = ?', [email]);

    if (!admin) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (Number(admin.is_active) === 0) {
      return res.status(403).json({ error: 'Your account has been suspended by the administrator.' });
    }

    const isMatch = await bcrypt.compare(parsed.data.password, admin.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signAuthToken(admin);

    setAuthCookie(req, res, token);

    return res.json({
      token,
      user: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('agri_qr_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https'),
  });
  return res.json({ message: 'Logged out successfully.' });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.admin });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.'),
  name: z.string().min(2).optional(),
});

router.put('/password', requireAuth, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
    }

    const admin = await db.get('SELECT * FROM admin_users WHERE id = ?', [req.admin.id]);
    const valid = await bcrypt.compare(parsed.data.currentPassword, admin.password_hash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
    const updatedName = parsed.data.name ? parsed.data.name.trim() : admin.name;

    await db.run(
      'UPDATE admin_users SET password_hash = ?, name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [newHash, updatedName, req.admin.id]
    );

    return res.json({ message: 'Admin credentials updated successfully.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
