import express from 'express';
import { db } from '../db/index.js';
import { requireAuth, isAdminUser } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get('/overview', async (req, res, next) => {
  try {
    const adminMode = isAdminUser(req.user);
    const ownerWhere = adminMode ? '' : 'WHERE c.owner_user_id = ?';
    const ownerParams = adminMode ? [] : [req.user.id];

    const [
      productTotals,
      qrTotals,
      companyTotals,
      userTotals,
      recentCompaniesRes,
      recentProductsRes,
      topScannedRes,
      productWiseRes,
      recentScansRes,
      allScansDatesRes,
      categoryCountsRes,
    ] = await Promise.all([
      db.get(
        `SELECT
          COUNT(*) AS total_products,
          SUM(CASE WHEN p.status = 'active' THEN 1 ELSE 0 END) AS active_products,
          SUM(CASE WHEN p.status = 'discontinued' THEN 1 ELSE 0 END) AS discontinued_products
         FROM products p
         INNER JOIN companies c ON c.id = p.company_id
         ${ownerWhere}`,
        ownerParams
      ),
      db.get(
        `SELECT
          COUNT(*) AS total_qr_codes,
          COALESCE(SUM(q.total_scans), 0) AS total_scans
         FROM qr_codes q
         INNER JOIN products p ON p.id = q.product_id
         INNER JOIN companies c ON c.id = p.company_id
         ${ownerWhere}`,
        ownerParams
      ),
      db.get(
        `SELECT COUNT(*) AS total_companies FROM companies c ${ownerWhere}`,
        ownerParams
      ),
      adminMode
        ? db.get(
            `SELECT
              COUNT(*) AS total_accounts,
              SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) AS total_customers,
              SUM(CASE WHEN role = 'customer' AND is_active = 1 THEN 1 ELSE 0 END) AS active_customers,
              SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS suspended_accounts
             FROM admin_users`
          )
        : Promise.resolve(null),
      adminMode
        ? db.query(
            `SELECT c.id, c.name, c.qr_prefix, c.created_at,
                    u.name AS owner_name, u.email AS owner_email,
                    (SELECT COUNT(*) FROM products p WHERE p.company_id = c.id) AS product_count,
                    (SELECT COALESCE(SUM(q.total_scans), 0)
                     FROM qr_codes q
                     INNER JOIN products p ON p.id = q.product_id
                     WHERE p.company_id = c.id) AS total_scans
             FROM companies c
             LEFT JOIN admin_users u ON u.id = c.owner_user_id
             ORDER BY c.created_at DESC, c.id DESC
             LIMIT 6`
          )
        : Promise.resolve({ rows: [] }),
      db.query(
        `SELECT p.id, p.name, p.category, p.technical_name, p.packing_size, p.status, p.image_url, p.created_at,
                c.name AS company_name, q.qr_code_id, q.public_url, q.total_scans, q.last_scanned_at
         FROM products p
         INNER JOIN companies c ON c.id = p.company_id
         LEFT JOIN qr_codes q ON q.product_id = p.id
         ${ownerWhere}
         ORDER BY p.created_at DESC, p.id DESC
         LIMIT 5`,
        ownerParams
      ),
      db.query(
        `SELECT p.id, p.name, p.category, q.qr_code_id, q.total_scans, q.last_scanned_at, c.name AS company_name
         FROM products p
         INNER JOIN companies c ON c.id = p.company_id
         INNER JOIN qr_codes q ON q.product_id = p.id
         ${ownerWhere}
         ORDER BY q.total_scans DESC, p.id ASC
         LIMIT 5`,
        ownerParams
      ),
      db.query(
        `SELECT p.id, p.name, p.category, p.status, q.qr_code_id, q.total_scans, q.last_scanned_at, c.name AS company_name
         FROM products p
         INNER JOIN companies c ON c.id = p.company_id
         INNER JOIN qr_codes q ON q.product_id = p.id
         ${ownerWhere}
         ORDER BY q.total_scans DESC, p.name ASC`,
        ownerParams
      ),
      db.query(
        `SELECT s.id, s.scanned_at, s.device_type, s.os_name, s.browser_name, s.approx_location,
                p.id AS product_id, p.name AS product_name, q.qr_code_id
         FROM scan_records s
         INNER JOIN products p ON p.id = s.product_id
         INNER JOIN companies c ON c.id = p.company_id
         INNER JOIN qr_codes q ON q.id = s.qr_code_id
         ${ownerWhere}
         ORDER BY s.scanned_at DESC, s.id DESC
         LIMIT 25`,
        ownerParams
      ),
      db.query(
        `SELECT s.scanned_at
         FROM scan_records s
         INNER JOIN products p ON p.id = s.product_id
         INNER JOIN companies c ON c.id = p.company_id
         ${ownerWhere}
         ORDER BY s.scanned_at DESC LIMIT 2000`,
        ownerParams
      ),
      db.query(
        `SELECT p.category, COUNT(*) AS count
         FROM products p
         INNER JOIN companies c ON c.id = p.company_id
         ${ownerWhere}
         GROUP BY p.category ORDER BY count DESC`,
        ownerParams
      ),
    ]);

    // Aggregate date-wise counts for the last 14 days in JS (compatible with both SQLite and PostgreSQL)
    const dayMap = new Map();
    const today = new Date();
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dayMap.set(key, 0);
    }

    for (const row of allScansDatesRes.rows) {
      if (!row.scanned_at) continue;
      const dayKey = new Date(row.scanned_at).toISOString().slice(0, 10);
      if (dayMap.has(dayKey)) {
        dayMap.set(dayKey, dayMap.get(dayKey) + 1);
      }
    }

    const dailyScans = Array.from(dayMap.entries()).map(([date, scans]) => ({
      date,
      scans,
    }));

    return res.json({
      summary: {
        total_companies: Number(companyTotals?.total_companies || 0),
        total_accounts: Number(userTotals?.total_accounts || 0),
        total_customers: Number(userTotals?.total_customers || 0),
        active_customers: Number(userTotals?.active_customers || 0),
        suspended_accounts: Number(userTotals?.suspended_accounts || 0),
        total_products: Number(productTotals?.total_products || 0),
        active_products: Number(productTotals?.active_products || 0),
        discontinued_products: Number(productTotals?.discontinued_products || 0),
        total_qr_codes: Number(qrTotals?.total_qr_codes || 0),
        total_scans: Number(qrTotals?.total_scans || 0),
      },
      recentCompanies: recentCompaniesRes.rows,
      recentProducts: recentProductsRes.rows,
      topScannedProducts: topScannedRes.rows,
      productWiseScans: productWiseRes.rows,
      recentScans: recentScansRes.rows,
      dailyScans,
      categories: categoryCountsRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
