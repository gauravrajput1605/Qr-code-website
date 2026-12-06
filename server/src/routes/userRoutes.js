import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, requireAdmin);

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name is required (min 2 characters).'),
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  role: z.enum(['customer', 'admin']).optional().default('customer'),
  is_active: z.union([z.boolean(), z.number()]).optional().default(true),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2, 'Name is required (min 2 characters).'),
  email: z.string().trim().email('Please provide a valid email address.'),
  role: z.enum(['customer', 'admin', 'superadmin']),
  is_active: z.union([z.boolean(), z.number()]).optional().default(true),
  newPassword: z.string().optional().default(''),
});

router.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const roleFilter = String(req.query.role || 'all').toLowerCase();

    const { rows: users } = await db.query(
      `SELECT
        u.id, u.name, u.email, u.role, u.is_active, u.created_at, u.updated_at,
        (SELECT COUNT(*) FROM companies c WHERE c.owner_user_id = u.id) AS company_count,
        (SELECT COUNT(*) FROM products p INNER JOIN companies c ON c.id = p.company_id WHERE c.owner_user_id = u.id) AS product_count,
        (SELECT COALESCE(SUM(q.total_scans), 0)
         FROM qr_codes q
         INNER JOIN products p ON p.id = q.product_id
         INNER JOIN companies c ON c.id = p.company_id
         WHERE c.owner_user_id = u.id) AS total_scans
       FROM admin_users u
       ORDER BY u.created_at DESC, u.id DESC`
    );

    const { rows: companies } = await db.query(
      'SELECT id, owner_user_id, name, qr_prefix FROM companies ORDER BY id ASC'
    );

    const companiesByOwner = new Map();
    for (const c of companies) {
      if (!c.owner_user_id) continue;
      if (!companiesByOwner.has(c.owner_user_id)) companiesByOwner.set(c.owner_user_id, []);
      companiesByOwner.get(c.owner_user_id).push(c);
    }

    const enriched = users
      .map((u) => ({
        ...u,
        is_active: Number(u.is_active ?? 1) === 1,
        company_count: Number(u.company_count || 0),
        product_count: Number(u.product_count || 0),
        total_scans: Number(u.total_scans || 0),
        companies: companiesByOwner.get(u.id) || [],
      }))
      .filter((u) => {
        if (roleFilter === 'customer' && u.role !== 'customer') return false;
        if (roleFilter === 'admin' && u.role !== 'admin' && u.role !== 'superadmin') return false;
        if (search) {
          const matchUser =
            u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search);
          const matchCompany = u.companies.some((c) => c.name.toLowerCase().includes(search));
          return matchUser || matchCompany;
        }
        return true;
      });

    return res.json({ users: enriched });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user data.' });
    }
    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.get('SELECT id FROM admin_users WHERE LOWER(TRIM(email)) = ?', [email]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const isActive = parsed.data.is_active ? 1 : 0;
    const insertRes = await db.run(
      'INSERT INTO admin_users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?)',
      [parsed.data.name, email, passwordHash, parsed.data.role, isActive]
    );

    const created = await db.get(
      'SELECT id, name, email, role, is_active, created_at FROM admin_users WHERE id = ?',
      [insertRes.lastInsertId]
    );
    return res.status(201).json({ user: created });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const targetId = Number(req.params.id);
    const existing = await db.get('SELECT * FROM admin_users WHERE id = ?', [targetId]);
    if (!existing) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user update.' });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const emailConflict = await db.get(
      'SELECT id FROM admin_users WHERE LOWER(TRIM(email)) = ? AND id != ?',
      [email, targetId]
    );
    if (emailConflict) {
      return res.status(409).json({ error: 'Another account already uses this email.' });
    }

    const isActive = parsed.data.is_active ? 1 : 0;
    if (targetId === req.user.id && isActive === 0) {
      return res.status(400).json({ error: 'You cannot suspend your own logged-in admin account.' });
    }
    if (targetId === req.user.id && parsed.data.role === 'customer') {
      return res.status(400).json({ error: 'You cannot demote your own logged-in admin account.' });
    }

    let passwordHash = existing.password_hash;
    if (parsed.data.newPassword && parsed.data.newPassword.trim().length > 0) {
      if (parsed.data.newPassword.trim().length < 8) {
        return res.status(400).json({ error: 'New password must be at least 8 characters.' });
      }
      passwordHash = await bcrypt.hash(parsed.data.newPassword.trim(), 12);
    }

    await db.run(
      `UPDATE admin_users
       SET name = ?, email = ?, role = ?, is_active = ?, password_hash = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [parsed.data.name, email, parsed.data.role, isActive, passwordHash, targetId]
    );

    const updated = await db.get(
      'SELECT id, name, email, role, is_active, created_at FROM admin_users WHERE id = ?',
      [targetId]
    );
    return res.json({ user: updated });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const targetId = Number(req.params.id);
    if (targetId === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own logged-in admin account.' });
    }
    const existing = await db.get('SELECT id, role FROM admin_users WHERE id = ?', [targetId]);
    if (!existing) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    if (existing.role === 'superadmin') {
      const adminCount = await db.get(
        "SELECT COUNT(*) AS count FROM admin_users WHERE role IN ('admin', 'superadmin')"
      );
      if (Number(adminCount?.count || 0) <= 1) {
        return res.status(400).json({ error: 'Cannot delete the last administrator account.' });
      }
    }

    await db.run('DELETE FROM admin_users WHERE id = ?', [targetId]);
    return res.json({ message: 'Account deleted successfully.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
