import { db } from '../db/index.js';
import { env } from '../config/env.js';

export async function getPublicBaseUrl(executor = db, req = null) {
  const row = await executor.get(
    "SELECT setting_value FROM app_settings WHERE setting_key = 'public_app_url'"
  );
  const stored = (row?.setting_value || env.publicAppUrl || '').replace(/\/+$/, '');
  if (stored && !stored.includes('localhost') && !stored.includes('127.0.0.1')) {
    return stored;
  }
  if (req && req.get('host')) {
    const host = req.get('host');
    if (!host.includes('localhost') && !host.includes('127.0.0.1')) {
      const proto = req.headers['x-forwarded-proto']?.toString().split(',')[0].trim() || req.protocol || 'https';
      return `${proto}://${host}`.replace(/\/+$/, '');
    }
  }
  return stored || 'http://localhost:5173';
}

export async function generateNextQrCodeId(prefixRaw, executor = db) {
  const prefix = (prefixRaw || 'SAMF-143').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'SAMF-143';
  const pattern = `${prefix}-%`;
  const { rows } = await executor.query(
    'SELECT qr_code_id FROM qr_codes WHERE qr_code_id LIKE ?',
    [pattern]
  );

  let maxNum = 0;
  const regex = new RegExp(`^${prefix.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}-(\\d+)$`);
  for (const row of rows) {
    const match = regex.exec(row.qr_code_id);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }

  let candidateNum = maxNum + 1;
  while (true) {
    const candidate = `${prefix}-${String(candidateNum).padStart(4, '0')}`;
    const exists = await executor.get(
      'SELECT id FROM qr_codes WHERE qr_code_id = ?',
      [candidate]
    );
    const prodExists = await executor.get(
      'SELECT id FROM products WHERE public_id = ?',
      [candidate]
    );
    if (!exists && !prodExists) {
      return candidate;
    }
    candidateNum += 1;
  }
}

export async function listProducts({ search = '', category = '', companyId = '', status = '', ownerUserId = null, limit = 100, offset = 0 } = {}) {
  const conditions = [];
  const params = [];

  if (ownerUserId) {
    conditions.push('c.owner_user_id = ?');
    params.push(Number(ownerUserId));
  }

  if (search && search.trim()) {
    const term = `%${search.trim().toLowerCase()}%`;
    conditions.push('(LOWER(p.name) LIKE ? OR LOWER(p.technical_name) LIKE ? OR LOWER(q.qr_code_id) LIKE ?)');
    params.push(term, term, term);
  }

  if (category && category !== 'all') {
    conditions.push('p.category = ?');
    params.push(category);
  }

  if (companyId && companyId !== 'all') {
    conditions.push('p.company_id = ?');
    params.push(Number(companyId));
  }

  if (status && status !== 'all') {
    conditions.push('p.status = ?');
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const sql = `
    SELECT
      p.*,
      c.name AS company_name,
      c.logo_url AS company_logo_url,
      q.id AS qr_record_id,
      q.qr_code_id,
      q.public_url,
      q.total_scans,
      q.last_scanned_at,
      q.regenerated_count
    FROM products p
    INNER JOIN companies c ON c.id = p.company_id
    LEFT JOIN qr_codes q ON q.product_id = p.id
    ${whereClause}
    ORDER BY p.created_at DESC, p.id DESC
    LIMIT ? OFFSET ?
  `;
  params.push(Number(limit), Number(offset));

  const { rows } = await db.query(sql, params);
  return rows;
}

async function hydrateProduct(productRow) {
  if (!productRow) return null;

  const [company, compositions, specifications, cropRecommendations, safety, qrCode] = await Promise.all([
    db.get('SELECT * FROM companies WHERE id = ?', [productRow.company_id]),
    db.query(
      'SELECT * FROM product_compositions WHERE product_id = ? ORDER BY sort_order ASC, id ASC',
      [productRow.id]
    ),
    db.query(
      'SELECT * FROM product_specifications WHERE product_id = ? ORDER BY sort_order ASC, id ASC',
      [productRow.id]
    ),
    db.query(
      'SELECT * FROM crop_recommendations WHERE product_id = ? ORDER BY sort_order ASC, id ASC',
      [productRow.id]
    ),
    db.get('SELECT * FROM safety_information WHERE product_id = ?', [productRow.id]),
    db.get('SELECT * FROM qr_codes WHERE product_id = ?', [productRow.id]),
  ]);

  return {
    ...productRow,
    company: company || null,
    compositions: compositions.rows,
    specifications: specifications.rows,
    crop_recommendations: cropRecommendations.rows,
    safety_information: safety || {
      directions_of_use: '',
      standard_instructions: '',
      precautions: '',
      antidote_first_aid: '',
      storage_instructions: '',
    },
    qr_code: qrCode || null,
  };
}

export async function getProductFullById(id) {
  const row = await db.get('SELECT * FROM products WHERE id = ?', [Number(id)]);
  return hydrateProduct(row);
}

export async function getProductFullByPublicId(publicId) {
  const normalized = String(publicId || '').trim();
  let row = await db.get('SELECT * FROM products WHERE public_id = ?', [normalized]);
  if (!row) {
    const qrRow = await db.get('SELECT product_id FROM qr_codes WHERE qr_code_id = ?', [normalized]);
    if (qrRow) {
      row = await db.get('SELECT * FROM products WHERE id = ?', [qrRow.product_id]);
    }
  }
  return hydrateProduct(row);
}

export async function createProduct(payload, req = null) {
  const company = await db.get('SELECT * FROM companies WHERE id = ?', [Number(payload.company_id)]);
  if (!company) {
    throw new Error('Selected company not found.');
  }

  const productId = await db.transaction(async (tx) => {
    const qrCodeId = await generateNextQrCodeId(company.qr_prefix || 'SAMF-143', tx);
    const baseUrl = await getPublicBaseUrl(tx, req);
    const publicUrl = `${baseUrl}/product/${qrCodeId}`;

    const prodRes = await tx.run(
      `INSERT INTO products (
        company_id, public_id, name, image_url, category, technical_name,
        packing_size, description, specifications_text, manufacturing_date, batch_number, status,
        manufactured_by, manufacturer_address, marketed_by, marketing_address,
        licence_number, registration_number, gazette_notification_number, gazette_date,
        state_registration_number, cin_number, customer_care_phone, customer_care_email, website_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        company.id,
        qrCodeId,
        payload.name.trim(),
        payload.image_url || '',
        payload.category.trim(),
        payload.technical_name || '',
        payload.packing_size || '',
        payload.description || '',
        payload.specifications_text || '',
        payload.manufacturing_date || '',
        payload.batch_number || '',
        payload.status === 'discontinued' ? 'discontinued' : 'active',
        payload.manufactured_by || company.name || '',
        payload.manufacturer_address || company.address || '',
        payload.marketed_by || company.marketing_company_details || company.name || '',
        payload.marketing_address || company.address || '',
        payload.licence_number || company.licence_number || '',
        payload.registration_number || company.registration_number || '',
        payload.gazette_notification_number || company.gazette_notification_number || '',
        payload.gazette_date || company.gazette_date || '',
        payload.state_registration_number || company.state_registration_number || '',
        payload.cin_number || company.cin_number || '',
        payload.customer_care_phone || company.customer_care_phone || '',
        payload.customer_care_email || company.customer_care_email || '',
        payload.website_url || company.website_url || '',
      ]
    );

    const newProductId = prodRes.lastInsertId;

    await insertChildRecords(tx, newProductId, payload);

    await tx.run(
      `INSERT INTO qr_codes (product_id, qr_code_id, public_url, total_scans)
       VALUES (?, ?, ?, 0)`,
      [newProductId, qrCodeId, publicUrl]
    );

    return newProductId;
  });

  return getProductFullById(productId);
}

export async function updateProduct(id, payload) {
  const existing = await db.get('SELECT * FROM products WHERE id = ?', [Number(id)]);
  if (!existing) {
    throw new Error('Product not found.');
  }

  // CRITICAL PERMANENT QR INVARIANT:
  // Never change `public_id` or `qr_codes.qr_code_id` or `qr_codes.public_url` when updating a product.
  await db.transaction(async (tx) => {
    await tx.run(
      `UPDATE products SET
        company_id = ?,
        name = ?,
        image_url = ?,
        category = ?,
        technical_name = ?,
        packing_size = ?,
        description = ?,
        specifications_text = ?,
        manufacturing_date = ?,
        batch_number = ?,
        status = ?,
        manufactured_by = ?,
        manufacturer_address = ?,
        marketed_by = ?,
        marketing_address = ?,
        licence_number = ?,
        registration_number = ?,
        gazette_notification_number = ?,
        gazette_date = ?,
        state_registration_number = ?,
        cin_number = ?,
        customer_care_phone = ?,
        customer_care_email = ?,
        website_url = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`,
      [
        Number(payload.company_id || existing.company_id),
        payload.name.trim(),
        payload.image_url !== undefined ? payload.image_url : existing.image_url,
        payload.category.trim(),
        payload.technical_name ?? '',
        payload.packing_size ?? '',
        payload.description ?? '',
        payload.specifications_text ?? '',
        payload.manufacturing_date ?? '',
        payload.batch_number ?? '',
        payload.status === 'discontinued' ? 'discontinued' : 'active',
        payload.manufactured_by ?? '',
        payload.manufacturer_address ?? '',
        payload.marketed_by ?? '',
        payload.marketing_address ?? '',
        payload.licence_number ?? '',
        payload.registration_number ?? '',
        payload.gazette_notification_number ?? '',
        payload.gazette_date ?? '',
        payload.state_registration_number ?? '',
        payload.cin_number ?? '',
        payload.customer_care_phone ?? '',
        payload.customer_care_email ?? '',
        payload.website_url ?? '',
        existing.id,
      ]
    );

    await tx.run('DELETE FROM product_compositions WHERE product_id = ?', [existing.id]);
    await tx.run('DELETE FROM product_specifications WHERE product_id = ?', [existing.id]);
    await tx.run('DELETE FROM crop_recommendations WHERE product_id = ?', [existing.id]);
    await tx.run('DELETE FROM safety_information WHERE product_id = ?', [existing.id]);

    await insertChildRecords(tx, existing.id, payload);
  });

  return getProductFullById(existing.id);
}

async function insertChildRecords(tx, productId, payload) {
  const compositions = Array.isArray(payload.compositions) ? payload.compositions : [];
  for (let i = 0; i < compositions.length; i += 1) {
    const item = compositions[i];
    if (!item?.ingredient_name?.trim()) continue;
    await tx.run(
      `INSERT INTO product_compositions (
        product_id, ingredient_name, percentage, measurement_unit, additional_details, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        productId,
        item.ingredient_name.trim(),
        String(item.percentage ?? '').trim(),
        String(item.measurement_unit ?? '%').trim() || '%',
        String(item.additional_details ?? '').trim(),
        i,
      ]
    );
  }

  const specifications = Array.isArray(payload.specifications) ? payload.specifications : [];
  for (let i = 0; i < specifications.length; i += 1) {
    const spec = specifications[i];
    if (!spec?.spec_name?.trim()) continue;
    await tx.run(
      `INSERT INTO product_specifications (product_id, spec_name, spec_value, sort_order)
       VALUES (?, ?, ?, ?)`,
      [productId, spec.spec_name.trim(), String(spec.spec_value ?? '').trim(), i]
    );
  }

  const crops = Array.isArray(payload.crop_recommendations) ? payload.crop_recommendations : [];
  for (let i = 0; i < crops.length; i += 1) {
    const crop = crops[i];
    if (!crop?.crop_name?.trim()) continue;
    await tx.run(
      `INSERT INTO crop_recommendations (
        product_id, crop_name, recommended_dosage, application_method,
        number_of_applications, application_timing, water_quantity, additional_instructions, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        crop.crop_name.trim(),
        String(crop.recommended_dosage ?? '').trim(),
        String(crop.application_method ?? '').trim(),
        String(crop.number_of_applications ?? '').trim(),
        String(crop.application_timing ?? '').trim(),
        String(crop.water_quantity ?? '').trim(),
        String(crop.additional_instructions ?? '').trim(),
        i,
      ]
    );
  }

  const safety = payload.safety_information || {};
  await tx.run(
    `INSERT INTO safety_information (
      product_id, directions_of_use, standard_instructions, precautions, antidote_first_aid, storage_instructions
    ) VALUES (?, ?, ?, ?, ?, ?)`,
    [
      productId,
      String(safety.directions_of_use ?? '').trim(),
      String(safety.standard_instructions ?? '').trim(),
      String(safety.precautions ?? '').trim(),
      String(safety.antidote_first_aid ?? '').trim(),
      String(safety.storage_instructions ?? '').trim(),
    ]
  );
}

export async function deleteProduct(id) {
  const res = await db.run('DELETE FROM products WHERE id = ?', [Number(id)]);
  return res.changes > 0;
}
