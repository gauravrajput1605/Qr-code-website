import express from 'express';
import { db } from '../db/index.js';
import { requireAuth, isAdminUser } from '../middleware/auth.js';
import { getPublicBaseUrl } from '../services/productService.js';
import {
  generateQrDataUrl,
  generateQrPngBuffer,
  generateQrSvgString,
  buildSingleQrPdfBuffer,
  buildBulkQrPdfBuffer,
  buildBulkQrZipStream,
} from '../services/qrService.js';

const router = express.Router();
router.use(requireAuth);

async function getQrItemByProductId(productId) {
  return db.get(
    `SELECT
      q.*,
      p.name AS product_name,
      p.technical_name,
      p.category,
      p.packing_size,
      p.status,
      p.public_id,
      c.name AS company_name,
      c.logo_url AS company_logo_url,
      c.owner_user_id
     FROM qr_codes q
     INNER JOIN products p ON p.id = q.product_id
     INNER JOIN companies c ON c.id = p.company_id
     WHERE q.product_id = ?`,
    [Number(productId)]
  );
}

router.get('/', async (req, res, next) => {
  try {
    const adminMode = isAdminUser(req.user);
    const whereClause = adminMode ? '' : 'WHERE c.owner_user_id = ?';
    const params = adminMode ? [] : [req.user.id];

    const { rows } = await db.query(
      `SELECT
        q.*,
        p.name AS product_name,
        p.technical_name,
        p.category,
        p.packing_size,
        p.status,
        p.image_url AS product_image_url,
        p.public_id,
        c.name AS company_name
       FROM qr_codes q
       INNER JOIN products p ON p.id = q.product_id
       INNER JOIN companies c ON c.id = p.company_id
       ${whereClause}
       ORDER BY q.created_at DESC, q.id DESC`,
      params
    );
    return res.json({ qrCodes: rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/:productId/preview', async (req, res, next) => {
  try {
    const item = await getQrItemByProductId(req.params.productId);
    if (!item) {
      return res.status(404).json({ error: 'QR code record not found for this product.' });
    }
    if (!isAdminUser(req.user) && item.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to access this QR code.' });
    }
    const [dataUrl, svg] = await Promise.all([
      generateQrDataUrl(item.public_url, 400),
      generateQrSvgString(item.public_url),
    ]);
    return res.json({ qr: item, dataUrl, svg });
  } catch (err) {
    return next(err);
  }
});

router.get('/:productId/download', async (req, res, next) => {
  try {
    const format = String(req.query.format || 'png').toLowerCase();
    const item = await getQrItemByProductId(req.params.productId);
    if (!item) {
      return res.status(404).json({ error: 'QR code not found.' });
    }
    if (!isAdminUser(req.user) && item.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to download this QR code.' });
    }
    const safeName = item.product_name.replace(/[^a-zA-Z0-9_-]+/g, '_');

    if (format === 'svg') {
      const svg = await generateQrSvgString(item.public_url);
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader('Content-Disposition', `attachment; filename="${item.qr_code_id}_${safeName}.svg"`);
      return res.send(svg);
    }

    if (format === 'pdf') {
      const pdf = await buildSingleQrPdfBuffer(item);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${item.qr_code_id}_${safeName}_Label.pdf"`);
      return res.send(pdf);
    }

    const png = await generateQrPngBuffer(item.public_url, 1000);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', `attachment; filename="${item.qr_code_id}_${safeName}.png"`);
    return res.send(png);
  } catch (err) {
    return next(err);
  }
});

router.post('/bulk-download', async (req, res, next) => {
  try {
    const productIds = Array.isArray(req.body?.productIds)
      ? req.body.productIds.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
      : [];
    const format = String(req.body?.format || 'pdf').toLowerCase();

    const adminMode = isAdminUser(req.user);
    let rows;
    if (productIds.length > 0) {
      const placeholders = productIds.map(() => '?').join(',');
      const ownerCondition = adminMode ? '' : 'AND c.owner_user_id = ?';
      const queryParams = adminMode ? productIds : [...productIds, req.user.id];
      const result = await db.query(
        `SELECT
          q.*, p.name AS product_name, p.technical_name, p.category, p.packing_size, c.name AS company_name
         FROM qr_codes q
         INNER JOIN products p ON p.id = q.product_id
         INNER JOIN companies c ON c.id = p.company_id
         WHERE q.product_id IN (${placeholders}) ${ownerCondition}
         ORDER BY q.id ASC`,
        queryParams
      );
      rows = result.rows;
    } else {
      const ownerWhere = adminMode ? '' : 'WHERE c.owner_user_id = ?';
      const queryParams = adminMode ? [] : [req.user.id];
      const result = await db.query(
        `SELECT
          q.*, p.name AS product_name, p.technical_name, p.category, p.packing_size, c.name AS company_name
         FROM qr_codes q
         INNER JOIN products p ON p.id = q.product_id
         INNER JOIN companies c ON c.id = p.company_id
         ${ownerWhere}
         ORDER BY q.id ASC`,
        queryParams
      );
      rows = result.rows;
    }

    if (!rows || rows.length === 0) {
      return res.status(400).json({ error: 'No QR codes found for bulk download.' });
    }

    if (format === 'pdf') {
      const pdf = await buildBulkQrPdfBuffer(rows);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="Bulk_Product_QR_Labels.pdf"');
      return res.send(pdf);
    }

    const zipFormat = format === 'svg-zip' ? 'svg' : format === 'both-zip' ? 'both' : 'png';
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="Bulk_QR_Codes_${zipFormat}.zip"`);
    await buildBulkQrZipStream(rows, zipFormat, res);
    return undefined;
  } catch (err) {
    return next(err);
  }
});

router.post('/:productId/regenerate', async (req, res, next) => {
  try {
    const item = await getQrItemByProductId(req.params.productId);
    if (!item) {
      return res.status(404).json({ error: 'QR code not found.' });
    }
    if (!isAdminUser(req.user) && item.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to regenerate this QR code.' });
    }

    // Keep qr_code_id and public_id permanent! Only update base domain if settings changed,
    // and record the regeneration event.
    const baseUrl = await getPublicBaseUrl(db, req);
    const permanentUrl = `${baseUrl}/product/${item.public_id}`;

    await db.run(
      `UPDATE qr_codes
       SET public_url = ?,
           regenerated_count = regenerated_count + 1,
           last_regenerated_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE product_id = ?`,
      [permanentUrl, Number(req.params.productId)]
    );

    const updated = await getQrItemByProductId(req.params.productId);
    const dataUrl = await generateQrDataUrl(updated.public_url, 400);
    return res.json({ qr: updated, dataUrl, message: 'QR image regenerated while preserving permanent URL.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
