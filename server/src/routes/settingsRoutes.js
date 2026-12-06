import express from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, requireAdmin);

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await db.query('SELECT setting_key, setting_value, updated_at FROM app_settings');
    const settings = {};
    for (const row of rows) {
      settings[row.setting_key] = row.setting_value;
    }
    return res.json({ settings });
  } catch (err) {
    return next(err);
  }
});

const updateSettingsSchema = z.object({
  public_app_url: z.string().url('Public App URL must be a valid URL (e.g., https://verify.yourdomain.com)'),
  platform_name: z.string().min(2).max(100),
  dedup_window_seconds: z.coerce.number().int().min(0).max(3600),
  sync_existing_qr_urls: z.boolean().optional().default(true),
});

router.put('/', async (req, res, next) => {
  try {
    const parsed = updateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings.' });
    }

    const cleanUrl = parsed.data.public_app_url.replace(/\/+$/, '');
    const entries = [
      ['public_app_url', cleanUrl],
      ['platform_name', parsed.data.platform_name.trim()],
      ['dedup_window_seconds', String(parsed.data.dedup_window_seconds)],
    ];

    await db.transaction(async (tx) => {
      for (const [key, value] of entries) {
        const exists = await tx.get('SELECT setting_key FROM app_settings WHERE setting_key = ?', [key]);
        if (exists) {
          await tx.run(
            'UPDATE app_settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = ?',
            [value, key]
          );
        } else {
          await tx.run(
            'INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?)',
            [key, value]
          );
        }
      }

      if (parsed.data.sync_existing_qr_urls) {
        const { rows } = await tx.query('SELECT id, qr_code_id FROM qr_codes');
        for (const qr of rows) {
          await tx.run(
            'UPDATE qr_codes SET public_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [`${cleanUrl}/product/${qr.qr_code_id}`, qr.id]
          );
        }
      }
    });

    return res.json({
      message: 'Settings saved successfully.',
      settings: {
        public_app_url: cleanUrl,
        platform_name: parsed.data.platform_name.trim(),
        dedup_window_seconds: String(parsed.data.dedup_window_seconds),
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
