import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const databaseUrl = process.env.DATABASE_URL || '';

const inferredPublicUrl =
  process.env.PUBLIC_APP_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : '') ||
  'http://localhost:5173';

const dbSsl =
  process.env.DB_SSL === 'true'
    ? true
    : process.env.DB_SSL === 'false'
    ? false
    : databaseUrl.includes('sslmode=require') || nodeEnv === 'production';

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv,
  publicAppUrl: inferredPublicUrl.replace(/\/+$/, ''),
  clientOrigin: process.env.CLIENT_ORIGIN || inferredPublicUrl,
  jwtSecret: process.env.JWT_SECRET || 'dev-insecure-jwt-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  ipHashSalt: process.env.IP_HASH_SALT || 'dev-ip-salt-change-me',
  adminName: process.env.ADMIN_NAME || 'System Administrator',
  adminEmail: process.env.ADMIN_EMAIL || 'admin@starbizagrotech.com',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@12345',
  dbClient: (process.env.DB_CLIENT || (databaseUrl ? 'postgres' : 'sqlite')).toLowerCase(),
  sqlitePath: path.resolve(serverRoot, process.env.SQLITE_PATH || './data/agrotech_qr.db'),
  databaseUrl,
  dbSsl,
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'agri-qr-verification',
  },
  serverRoot,
  uploadsDir: path.join(serverRoot, 'uploads'),
};

export const hasCloudinaryConfig = () =>
  Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret);
