import crypto from 'crypto';
import express from 'express';
import { db } from '../db/index.js';
import { env } from '../config/env.js';
import { getProductFullByPublicId } from '../services/productService.js';

const router = express.Router();

function parseUserAgent(ua = '') {
  const lower = ua.toLowerCase();
  let deviceType = 'Desktop';
  if (/ipad|tablet|playbook|silk/i.test(ua)) deviceType = 'Tablet';
  else if (/mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua)) deviceType = 'Mobile';

  let osName = 'Unknown';
  if (lower.includes('android')) osName = 'Android';
  else if (lower.includes('iphone') || lower.includes('ipad')) osName = 'iOS';
  else if (lower.includes('windows')) osName = 'Windows';
  else if (lower.includes('mac os')) osName = 'macOS';
  else if (lower.includes('linux')) osName = 'Linux';

  let browserName = 'Browser';
  if (lower.includes('edg/')) browserName = 'Edge';
  else if (lower.includes('chrome/') && !lower.includes('edg/')) browserName = 'Chrome';
  else if (lower.includes('safari/') && !lower.includes('chrome/')) browserName = 'Safari';
  else if (lower.includes('firefox/')) browserName = 'Firefox';

  return { deviceType, osName, browserName };
}

function getCoarseLocation(req) {
  const country =
    req.headers['cf-ipcountry'] ||
    req.headers['x-vercel-ip-country'] ||
    req.headers['x-country-code'] ||
    '';
  const region =
    req.headers['x-vercel-ip-country-region'] ||
    req.headers['x-region-code'] ||
    '';
  const city = req.headers['x-vercel-ip-city'] || '';

  const parts = [city, region, country].filter(Boolean).map((p) => decodeURIComponent(String(p)));
  if (parts.length > 0) {
    return parts.join(', ');
  }
  const ip = req.ip || req.socket?.remoteAddress || '';
  if (ip === '127.0.0.1' || ip === '::1' || ip.includes('127.0.0.1') || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return 'Local Network';
  }
  return 'Approximate Location Unavailable';
}

router.get('/products/:publicId', async (req, res, next) => {
  try {
    const product = await getProductFullByPublicId(req.params.publicId);
    if (!product) {
      return res.status(404).json({ error: 'Product verification record not found.' });
    }
    const platformRow = await db.get(
      "SELECT setting_value FROM app_settings WHERE setting_key = 'platform_name'"
    );
    return res.json({
      product,
      platform_name: platformRow?.setting_value || 'Starbiz Agrotech Verification',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/products/:publicId/scan', async (req, res, next) => {
  try {
    const product = await getProductFullByPublicId(req.params.publicId);
    if (!product || !product.qr_code) {
      return res.status(404).json({ error: 'Product QR record not found.' });
    }

    const dedupSetting = await db.get(
      "SELECT setting_value FROM app_settings WHERE setting_key = 'dedup_window_seconds'"
    );
    const dedupSeconds = Math.max(0, Number(dedupSetting?.setting_value ?? 15));

    const ip = req.headers['x-forwarded-for']?.toString().split(',')[0].trim() || req.ip || 'unknown';
    const ua = req.headers['user-agent'] || 'unknown';
    const visitorHash = crypto
      .createHash('sha256')
      .update(`${ip}|${ua}|${env.ipHashSalt}`)
      .digest('hex');

    let counted = false;

    if (dedupSeconds > 0) {
      const recent = await db.get(
        'SELECT scanned_at FROM scan_records WHERE product_id = ? AND visitor_hash = ? ORDER BY id DESC LIMIT 1',
        [product.id, visitorHash]
      );
      if (recent?.scanned_at) {
        const lastMs = new Date(recent.scanned_at).getTime();
        const diffSec = (Date.now() - lastMs) / 1000;
        if (Number.isFinite(diffSec) && diffSec < dedupSeconds) {
          return res.json({
            counted: false,
            deduplicated: true,
            total_scans: Number(product.qr_code.total_scans),
            last_scanned_at: product.qr_code.last_scanned_at,
          });
        }
      }
    }

    const { deviceType, osName, browserName } = parseUserAgent(ua);
    const approxLocation = getCoarseLocation(req);
    const nowIso = new Date().toISOString();

    const updatedQr = await db.transaction(async (tx) => {
      await tx.run(
        `INSERT INTO scan_records (
          qr_code_id, product_id, scanned_at, visitor_hash, device_type, os_name, browser_name, approx_location
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [product.qr_code.id, product.id, nowIso, visitorHash, deviceType, osName, browserName, approxLocation]
      );

      await tx.run(
        `UPDATE qr_codes
         SET total_scans = total_scans + 1,
             last_scanned_at = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [nowIso, product.qr_code.id]
      );

      return tx.get('SELECT total_scans, last_scanned_at FROM qr_codes WHERE id = ?', [product.qr_code.id]);
    });

    counted = true;
    return res.json({
      counted,
      deduplicated: false,
      total_scans: Number(updatedQr.total_scans),
      last_scanned_at: updatedQr.last_scanned_at,
    });
  } catch (err) {
    return next(err);
  }
});

// Clean built-in SVG assets for the seeded sample company & BIO 330 product
router.get('/assets/sample-company-logo.svg', (_req, res) => {
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f2b5b"/>
      <stop offset="100%" stop-color="#0e7490"/>
    </linearGradient>
  </defs>
  <rect width="160" height="160" rx="28" fill="url(#bg)"/>
  <circle cx="80" cy="80" r="56" fill="#ffffff" fill-opacity="0.12" stroke="#38bdf8" stroke-width="2"/>
  <path d="M80 34 C98 52, 114 70, 114 92 C114 112, 99 126, 80 126 C61 126, 46 112, 46 92 C46 70, 62 52, 80 34 Z" fill="#22c55e"/>
  <path d="M80 46 L80 116 M80 74 L98 62 M80 90 L62 78" stroke="#ffffff" stroke-width="4" stroke-linecap="round" fill="none"/>
  <text x="80" y="146" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="#ffffff" text-anchor="middle" letter-spacing="1.5">STARBIZ</text>
</svg>`);
});

router.get('/assets/sample-bio330.svg', (_req, res) => {
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 360">
  <rect width="320" height="360" rx="20" fill="#f8fafc"/>
  <rect x="115" y="34" width="90" height="28" rx="6" fill="#0f2b5b"/>
  <path d="M122 62 L198 62 L218 98 L218 308 C218 320, 208 330, 196 330 L124 330 C112 330, 102 320, 102 308 L102 98 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="4"/>
  <rect x="110" y="118" width="100" height="168" rx="10" fill="#0f2b5b"/>
  <rect x="110" y="118" width="100" height="38" rx="10" fill="#16a34a"/>
  <text x="160" y="142" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="#ffffff" text-anchor="middle">STARBIZ AGRO</text>
  <text x="160" y="192" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="#ffffff" text-anchor="middle">BIO 330</text>
  <text x="160" y="216" font-family="Arial, sans-serif" font-size="11" fill="#38bdf8" text-anchor="middle">Basil Oil (Eugenol) 2%</text>
  <rect x="128" y="238" width="64" height="24" rx="12" fill="#0ea5e9" fill-opacity="0.25" stroke="#38bdf8" stroke-width="1"/>
  <text x="160" y="254" font-family="Arial, sans-serif" font-size="10" font-weight="bold" fill="#e0f2fe" text-anchor="middle">BIOSTIMULANT</text>
</svg>`);
});

export default router;
