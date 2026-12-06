import express from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { requireAuth, isAdminUser } from '../middleware/auth.js';
import { imageUpload, handleUploadError } from '../middleware/upload.js';
import { storeUploadedImage } from '../services/storage.js';

const router = express.Router();
router.use(requireAuth);

const companySchema = z.object({
  owner_user_id: z.union([z.coerce.number().int().positive(), z.null(), z.literal('')]).optional(),
  name: z.string().min(2, 'Company name is required'),
  logo_url: z.string().optional().default(''),
  address: z.string().optional().default(''),
  manufacturer_details: z.string().optional().default(''),
  marketing_company_details: z.string().optional().default(''),
  licence_number: z.string().optional().default(''),
  registration_number: z.string().optional().default(''),
  gazette_notification_number: z.string().optional().default(''),
  gazette_date: z.string().optional().default(''),
  state_registration_number: z.string().optional().default(''),
  cin_number: z.string().optional().default(''),
  customer_care_phone: z.string().optional().default(''),
  customer_care_email: z.string().optional().default(''),
  website_url: z.string().optional().default(''),
  qr_prefix: z.string().min(2).max(20).optional().default('SAMF-143'),
  is_default: z.union([z.boolean(), z.number()]).optional().default(false),
});

router.get('/', async (req, res, next) => {
  try {
    const adminMode = isAdminUser(req.user);
    const whereClause = adminMode ? '' : 'WHERE c.owner_user_id = ?';
    const params = adminMode ? [] : [req.user.id];

    const { rows } = await db.query(
      `SELECT c.*,
              u.name AS owner_name,
              u.email AS owner_email,
              (SELECT COUNT(*) FROM products p WHERE p.company_id = c.id) AS product_count
       FROM companies c
       LEFT JOIN admin_users u ON u.id = c.owner_user_id
       ${whereClause}
       ORDER BY c.is_default DESC, c.id ASC`,
      params
    );
    return res.json({ companies: rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const company = await db.get('SELECT * FROM companies WHERE id = ?', [Number(req.params.id)]);
    if (!company) {
      return res.status(404).json({ error: 'Company not found.' });
    }
    if (!isAdminUser(req.user) && company.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to access this company.' });
    }
    return res.json({ company });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/upload-logo',
  imageUpload.single('image'),
  handleUploadError,
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Please select a logo image to upload.' });
      }
      const result = await storeUploadedImage(req.file, 'logos');
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  }
);

router.post('/', async (req, res, next) => {
  try {
    const parsed = companySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid company data.' });
    }
    const d = parsed.data;
    const isDefault = d.is_default ? 1 : 0;

    const createdId = await db.transaction(async (tx) => {
      if (isDefault) {
        if (isAdminUser(req.user)) {
          await tx.run('UPDATE companies SET is_default = 0 WHERE owner_user_id IS NULL OR owner_user_id = ?', [req.user.id]);
        } else {
          await tx.run('UPDATE companies SET is_default = 0 WHERE owner_user_id = ?', [req.user.id]);
        }
      }
      const targetOwnerId =
        isAdminUser(req.user) && d.owner_user_id !== undefined
          ? d.owner_user_id
            ? Number(d.owner_user_id)
            : null
          : req.user.id;
      const resInsert = await tx.run(
        `INSERT INTO companies (
          owner_user_id, name, logo_url, address, manufacturer_details, marketing_company_details,
          licence_number, registration_number, gazette_notification_number, gazette_date,
          state_registration_number, cin_number, customer_care_phone, customer_care_email,
          website_url, qr_prefix, is_default
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          targetOwnerId,
          d.name.trim(),
          d.logo_url,
          d.address,
          d.manufacturer_details,
          d.marketing_company_details,
          d.licence_number,
          d.registration_number,
          d.gazette_notification_number,
          d.gazette_date,
          d.state_registration_number,
          d.cin_number,
          d.customer_care_phone,
          d.customer_care_email,
          d.website_url,
          d.qr_prefix.trim().toUpperCase(),
          isDefault,
        ]
      );
      return resInsert.lastInsertId;
    });

    const company = await db.get('SELECT * FROM companies WHERE id = ?', [createdId]);
    return res.status(201).json({ company });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const companyId = Number(req.params.id);
    const existing = await db.get('SELECT * FROM companies WHERE id = ?', [companyId]);
    if (!existing) {
      return res.status(404).json({ error: 'Company not found.' });
    }
    if (!isAdminUser(req.user) && existing.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to edit this company.' });
    }

    const parsed = companySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid company data.' });
    }
    const d = parsed.data;
    const isDefault = d.is_default ? 1 : 0;

    await db.transaction(async (tx) => {
      if (isDefault) {
        if (existing.owner_user_id) {
          await tx.run('UPDATE companies SET is_default = 0 WHERE owner_user_id = ?', [existing.owner_user_id]);
        } else {
          await tx.run('UPDATE companies SET is_default = 0 WHERE owner_user_id IS NULL');
        }
      }
      const updatedOwnerId =
        isAdminUser(req.user) && d.owner_user_id !== undefined
          ? d.owner_user_id
            ? Number(d.owner_user_id)
            : null
          : existing.owner_user_id;
      await tx.run(
        `UPDATE companies SET
          owner_user_id = ?, name = ?, logo_url = ?, address = ?, manufacturer_details = ?,
          marketing_company_details = ?, licence_number = ?, registration_number = ?,
          gazette_notification_number = ?, gazette_date = ?, state_registration_number = ?,
          cin_number = ?, customer_care_phone = ?, customer_care_email = ?,
          website_url = ?, qr_prefix = ?, is_default = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`,
        [
          updatedOwnerId,
          d.name.trim(),
          d.logo_url,
          d.address,
          d.manufacturer_details,
          d.marketing_company_details,
          d.licence_number,
          d.registration_number,
          d.gazette_notification_number,
          d.gazette_date,
          d.state_registration_number,
          d.cin_number,
          d.customer_care_phone,
          d.customer_care_email,
          d.website_url,
          d.qr_prefix.trim().toUpperCase(),
          isDefault,
          companyId,
        ]
      );
    });

    const company = await db.get('SELECT * FROM companies WHERE id = ?', [companyId]);
    return res.json({ company });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const companyId = Number(req.params.id);
    const existing = await db.get('SELECT * FROM companies WHERE id = ?', [companyId]);
    if (!existing) {
      return res.status(404).json({ error: 'Company not found.' });
    }
    if (!isAdminUser(req.user) && existing.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to delete this company.' });
    }
    const countRow = await db.get('SELECT COUNT(*) AS count FROM products WHERE company_id = ?', [companyId]);
    if (Number(countRow?.count || 0) > 0) {
      return res.status(409).json({
        error: 'Cannot delete this company while products are linked to it. Reassign or delete those products first.',
      });
    }
    const del = await db.run('DELETE FROM companies WHERE id = ?', [companyId]);
    if (del.changes === 0) {
      return res.status(404).json({ error: 'Company not found.' });
    }
    return res.json({ message: 'Company deleted successfully.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
