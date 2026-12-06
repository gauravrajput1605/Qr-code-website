import express from 'express';
import { z } from 'zod';
import { requireAuth, isAdminUser } from '../middleware/auth.js';
import { db } from '../db/index.js';
import { imageUpload, handleUploadError } from '../middleware/upload.js';
import { storeUploadedImage } from '../services/storage.js';
import {
  listProducts,
  getProductFullById,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../services/productService.js';

const router = express.Router();
router.use(requireAuth);

const productSchema = z.object({
  company_id: z.coerce.number().int().positive('Company is required'),
  name: z.string().min(1, 'Product name is required'),
  image_url: z.string().optional().default(''),
  category: z.string().min(1, 'Product category is required'),
  technical_name: z.string().optional().default(''),
  packing_size: z.string().optional().default(''),
  description: z.string().optional().default(''),
  specifications_text: z.string().optional().default(''),
  manufacturing_date: z.string().optional().default(''),
  batch_number: z.string().optional().default(''),
  status: z.enum(['active', 'discontinued']).optional().default('active'),
  manufactured_by: z.string().optional().default(''),
  manufacturer_address: z.string().optional().default(''),
  marketed_by: z.string().optional().default(''),
  marketing_address: z.string().optional().default(''),
  licence_number: z.string().optional().default(''),
  registration_number: z.string().optional().default(''),
  gazette_notification_number: z.string().optional().default(''),
  gazette_date: z.string().optional().default(''),
  state_registration_number: z.string().optional().default(''),
  cin_number: z.string().optional().default(''),
  customer_care_phone: z.string().optional().default(''),
  customer_care_email: z.string().optional().default(''),
  website_url: z.string().optional().default(''),
  compositions: z
    .array(
      z.object({
        ingredient_name: z.string().optional().default(''),
        percentage: z.union([z.string(), z.number()]).optional().default(''),
        measurement_unit: z.string().optional().default('%'),
        additional_details: z.string().optional().default(''),
      })
    )
    .optional()
    .default([]),
  specifications: z
    .array(
      z.object({
        spec_name: z.string().optional().default(''),
        spec_value: z.string().optional().default(''),
      })
    )
    .optional()
    .default([]),
  crop_recommendations: z
    .array(
      z.object({
        crop_name: z.string().optional().default(''),
        recommended_dosage: z.string().optional().default(''),
        application_method: z.string().optional().default(''),
        number_of_applications: z.string().optional().default(''),
        application_timing: z.string().optional().default(''),
        water_quantity: z.string().optional().default(''),
        additional_instructions: z.string().optional().default(''),
      })
    )
    .optional()
    .default([]),
  safety_information: z
    .object({
      directions_of_use: z.string().optional().default(''),
      standard_instructions: z.string().optional().default(''),
      precautions: z.string().optional().default(''),
      antidote_first_aid: z.string().optional().default(''),
      storage_instructions: z.string().optional().default(''),
    })
    .optional()
    .default({}),
});

router.get('/', async (req, res, next) => {
  try {
    const { search, category, companyId, status, limit, offset } = req.query;
    const ownerUserId = isAdminUser(req.user) ? null : req.user.id;
    const products = await listProducts({ search, category, companyId, status, ownerUserId, limit, offset });
    return res.json({ products });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/upload-image',
  imageUpload.single('image'),
  handleUploadError,
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Please select a product image to upload.' });
      }
      const result = await storeUploadedImage(req.file, 'products');
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/:id', async (req, res, next) => {
  try {
    const product = await getProductFullById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    if (!isAdminUser(req.user) && product.company?.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to view this product.' });
    }
    return res.json({ product });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product payload.' });
    }
    const company = await db.get('SELECT id, owner_user_id FROM companies WHERE id = ?', [parsed.data.company_id]);
    if (!company) {
      return res.status(404).json({ error: 'Selected company not found.' });
    }
    if (!isAdminUser(req.user) && company.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only add products under your own company.' });
    }
    const product = await createProduct(parsed.data, req);
    return res.status(201).json({ product });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product payload.' });
    }
    const existing = await getProductFullById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    if (!isAdminUser(req.user) && existing.company?.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to edit this product.' });
    }
    if (!isAdminUser(req.user)) {
      const targetCompany = await db.get('SELECT id, owner_user_id FROM companies WHERE id = ?', [parsed.data.company_id]);
      if (!targetCompany || targetCompany.owner_user_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only assign products to your own company.' });
      }
    }
    const product = await updateProduct(req.params.id, parsed.data);
    return res.json({ product });
  } catch (err) {
    if (err.message === 'Product not found.') {
      return res.status(404).json({ error: err.message });
    }
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const existing = await getProductFullById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    if (!isAdminUser(req.user) && existing.company?.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to delete this product.' });
    }
    const deleted = await deleteProduct(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    return res.json({ message: 'Product deleted successfully.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
