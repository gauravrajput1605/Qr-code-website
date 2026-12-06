import bcrypt from 'bcryptjs';
import { db } from './index.js';
import { env } from '../config/env.js';

export async function seedDatabase() {
  // 1. Seed default app_settings
  const defaultSettings = [
    ['public_app_url', env.publicAppUrl],
    ['platform_name', 'Starbiz Agrotech Verification'],
    ['dedup_window_seconds', '15'],
  ];

  for (const [key, value] of defaultSettings) {
    const existing = await db.get('SELECT setting_key FROM app_settings WHERE setting_key = ?', [key]);
    if (!existing) {
      await db.run(
        'INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?)',
        [key, value]
      );
    }
  }

  // 2. Seed initial Admin user if no admin exists
  const adminCountRow = await db.get('SELECT COUNT(*) AS count FROM admin_users');
  const adminCount = Number(adminCountRow?.count || 0);
  if (adminCount === 0) {
    const passwordHash = await bcrypt.hash(env.adminPassword, 12);
    await db.run(
      'INSERT INTO admin_users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [env.adminName, env.adminEmail.toLowerCase(), passwordHash, 'superadmin']
    );
    console.log(`[Seed] Created initial admin account: ${env.adminEmail}`);
  }

  // 3. Seed Sample Company if no company exists
  const companyCountRow = await db.get('SELECT COUNT(*) AS count FROM companies');
  const companyCount = Number(companyCountRow?.count || 0);
  let companyId = null;

  if (companyCount === 0) {
    const res = await db.run(
      `INSERT INTO companies (
        name, logo_url, address, manufacturer_details, marketing_company_details,
        licence_number, registration_number, gazette_notification_number, gazette_date,
        state_registration_number, cin_number, customer_care_phone, customer_care_email,
        website_url, qr_prefix, is_default
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Starbiz Agrotech Micronutrient and Fertilizer',
        '/api/public/assets/sample-company-logo.svg',
        'Plot No. 42, Agro Industrial Estate, MIDC Phase II, Nashik - 422010, Maharashtra, India (Sample Address)',
        'Starbiz Agrotech Micronutrient and Fertilizer (Sample Mfg. Unit), Plot No. 42, Agro Industrial Estate, Nashik - 422010',
        'Starbiz Agrotech Marketing Division (Sample), Suite 305, Krishi Bhavan Complex, Pune - 411005, Maharashtra',
        'LIC/FCO/MH/2025/00143 (Sample)',
        'REG/BIO/2025/SAMF-143 (Sample)',
        'S.O. 2345(E) / Gazette Sample Ref.',
        '2025-02-14',
        'MH/AGRI/BIO/2025/8821 (Sample)',
        'U24299MH2022PTC000143 (Sample)',
        '+91 1800-000-0143',
        'care@starbizagrotech.example.com',
        'https://starbizagrotech.example.com',
        'SAMF-143',
        1,
      ]
    );
    companyId = res.lastInsertId;
    console.log('[Seed] Created sample company: Starbiz Agrotech Micronutrient and Fertilizer');
  } else {
    const existingCo = await db.get('SELECT id FROM companies ORDER BY is_default DESC, id ASC LIMIT 1');
    companyId = existingCo.id;
  }

  // 4. Seed Sample Product BIO 330 if no products exist
  const productCountRow = await db.get('SELECT COUNT(*) AS count FROM products');
  const productCount = Number(productCountRow?.count || 0);

  if (productCount === 0 && companyId) {
    const publicId = 'SAMF-143-0001';
    const urlRow = await db.get("SELECT setting_value FROM app_settings WHERE setting_key = 'public_app_url'");
    const baseUrl = (urlRow?.setting_value || env.publicAppUrl).replace(/\/+$/, '');
    const publicUrl = `${baseUrl}/product/${publicId}`;

    await db.transaction(async (tx) => {
      const prodRes = await tx.run(
        `INSERT INTO products (
          company_id, public_id, name, image_url, category, technical_name,
          packing_size, description, manufacturing_date, batch_number, status,
          manufactured_by, manufacturer_address, marketed_by, marketing_address,
          licence_number, registration_number, gazette_notification_number, gazette_date,
          state_registration_number, cin_number, customer_care_phone, customer_care_email, website_url
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          companyId,
          publicId,
          'BIO 330',
          '/api/public/assets/sample-bio330.svg',
          'Biostimulant',
          'Basil Oil (Eugenol) 2% (Liquid)',
          '1 Litre / 500 ml / 250 ml',
          'BIO 330 is an advanced botanical biostimulant formulated with Basil Oil (Eugenol) 2% (Liquid) designed to promote vigorous vegetative growth, improved flowering, fruit setting, and stress tolerance in horticultural and field crops. (Sample editable description — not verified regulatory data.)',
          '2026-01-15',
          'SB-BIO330-2601 (Sample)',
          'active',
          'Starbiz Agrotech Micronutrient and Fertilizer',
          'Plot No. 42, Agro Industrial Estate, MIDC Phase II, Nashik - 422010, Maharashtra (Sample)',
          'Starbiz Agrotech Marketing Division',
          'Suite 305, Krishi Bhavan Complex, Pune - 411005, Maharashtra (Sample)',
          'LIC/FCO/MH/2025/00143 (Sample)',
          'REG/BIO/2025/SAMF-143 (Sample)',
          'S.O. 2345(E) / Gazette Sample Ref.',
          '2025-02-14',
          'MH/AGRI/BIO/2025/8821 (Sample)',
          'U24299MH2022PTC000143 (Sample)',
          '+91 1800-000-0143',
          'care@starbizagrotech.example.com',
          'https://starbizagrotech.example.com',
        ]
      );
      const productId = prodRes.lastInsertId;

      const compositions = [
        ['Basil Oil (Eugenol)', '5', '%', 'Minimum 5% active botanical extract'],
        ['Tween 80', '6', '%', 'Minimum 6% emulsifier'],
        ['Cotton Seed Oil', '89', '%', 'Minimum 89% carrier base'],
      ];
      for (let i = 0; i < compositions.length; i += 1) {
        const [ing, pct, unit, details] = compositions[i];
        await tx.run(
          `INSERT INTO product_compositions (product_id, ingredient_name, percentage, measurement_unit, additional_details, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [productId, ing, pct, unit, details, i]
        );
      }

      // Leave specifications blank so the administrator can enter custom specifications freely.

      await tx.run(
        `INSERT INTO crop_recommendations (
          product_id, crop_name, recommended_dosage, application_method,
          number_of_applications, application_timing, water_quantity, additional_instructions, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          productId,
          'Tomato',
          '1000 ml/ha',
          'Foliar Application',
          'Three foliar applications',
          'Vegetative, Pre-flowering, and Fruit development stages (Sample)',
          '400 - 500 Litres/ha',
          'Three foliar applications at 1000 ml/ha. Shake bottle thoroughly before dilution. (Sample editable recommendation)',
          0,
        ]
      );

      await tx.run(
        `INSERT INTO safety_information (
          product_id, directions_of_use, standard_instructions, precautions, antidote_first_aid, storage_instructions
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          productId,
          'Shake the container well before use. Measure the recommended dose of 1000 ml/ha (approx. 2–2.5 ml per litre of water) and mix thoroughly into the spray tank. Apply evenly as a foliar spray during cool morning or late afternoon hours. (Sample)',
          'Use clean water for spray preparation. Avoid spraying during peak midday heat or immediately before heavy rainfall. Compatible with most commonly used agricultural inputs; conduct a small jar test before tank mixing. (Sample)',
          'Keep out of reach of children, pets, and livestock. Wear protective gloves, eye protection, and mask while handling and spraying. Do not eat, drink, or smoke during application. Wash hands and exposed skin thoroughly after use. (Sample)',
          'No specific antidote. Treat symptomatically. In case of skin contact, wash thoroughly with soap and water. In case of eye contact, flush gently with clean water for at least 15 minutes. If swallowed, seek immediate medical attention and show the product label. (Sample)',
          'Store in original tightly closed container in a cool, dry, well-ventilated place away from direct sunlight, heat sources, food, and animal feed. (Sample)',
        ]
      );

      await tx.run(
        `INSERT INTO qr_codes (product_id, qr_code_id, public_url, total_scans)
         VALUES (?, ?, ?, ?)`,
        [productId, publicId, publicUrl, 0]
      );
    });

    console.log('[Seed] Created sample product: BIO 330 (SAMF-143-0001)');
  }
}
