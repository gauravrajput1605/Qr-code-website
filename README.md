# Agricultural Product QR Code Generator & Verification Website

A full-stack, production-ready QR code product verification platform built with **React + Vite + Tailwind CSS**, **Node.js + Express.js**, **PostgreSQL / SQLite**, **QRCode**, **PDFKit**, **Archiver**, and **Cloudinary** (with local persistent upload fallback).

---

## 1. Permanent QR Code Architecture

Every registered product receives:
1. A unique QR code ID (for example: `SAMF-143-0001`), generated sequentially from the company's QR prefix.
2. A permanent public verification URL hosted on your own domain:
   `https://yourdomain.com/product/SAMF-143-0001`
3. A QR code encoding **only** that permanent URL.

Because no third-party QR SaaS or expiring shortener is used:
- QR codes **never expire** due to external subscriptions.
- Updating product details (name, image, compositions, specifications, safety instructions, crop recommendations) updates the live database record while keeping the exact same QR code ID and public URL.
- Marking a product as `discontinued` keeps the verification URL active and displays a clear discontinued notice on the public verification page.
- QR codes remain functional for as long as your domain, hosting, and database remain active.

---

## 2. Project Structure

```text
agri-qr-verification/
├── .env.example
├── package.json
├── README.md
├── client/                     # React + Vite + Tailwind CSS frontend
│   ├── vite.config.js
│   └── src/
│       ├── api/client.js
│       ├── context/AuthContext.jsx
│       ├── components/
│       └── pages/
│           ├── admin/          # Login, Dashboard, Companies, Product Form, Products, QR, Analytics, Settings
│           └── public/         # Home lookup, Public Product Verification Page, 404
└── server/                     # Node.js + Express.js backend
    ├── .env.example
    ├── data/                   # SQLite DB (when DB_CLIENT=sqlite)
    ├── uploads/                # Uploaded images (when Cloudinary is not configured)
    └── src/
        ├── config/env.js
        ├── db/                 # Unified SQLite + PostgreSQL adapter, schemas & seed
        ├── middleware/         # JWT auth & Multer image validation
        ├── services/           # Storage, QR/PDF/ZIP generation, Product CRUD
        └── routes/             # Auth, Companies, Products, QR, Analytics, Settings, Public
```

---

## 3. Environment Variables

Copy `.env.example` to `server/.env` and configure values as needed:

```env
PORT=5000
NODE_ENV=development
PUBLIC_APP_URL=http://localhost:5173
CLIENT_ORIGIN=http://localhost:5173

JWT_SECRET=replace-with-strong-random-secret
JWT_EXPIRES_IN=7d
IP_HASH_SALT=replace-with-random-salt

ADMIN_NAME=System Administrator
ADMIN_EMAIL=admin@starbizagrotech.com
ADMIN_PASSWORD=Admin@12345

# Local Development (Zero setup):
DB_CLIENT=sqlite
SQLITE_PATH=./data/agrotech_qr.db

# Production PostgreSQL (uncomment and set DB_CLIENT=postgres):
# DB_CLIENT=postgres
# DATABASE_URL=postgresql://user:password@host:5432/agri_qr_db
# DB_SSL=true

# Optional Cloudinary Image Storage:
# CLOUDINARY_CLOUD_NAME=your_cloud_name
# CLOUDINARY_API_KEY=your_api_key
# CLOUDINARY_API_SECRET=your_api_secret
# CLOUDINARY_FOLDER=agri-qr-verification
```

---

## 4. Installation & Local Development

### Prerequisites
- Node.js 22+ (tested on Node v26.5.0)
- npm 10+

### Install dependencies
```bash
npm install
npm run install:all
```

### Seed sample database (runs automatically on server start, or manually)
```bash
npm run seed
```

### Start both Backend API (`:5000`) and Frontend (`:5173`)
```bash
npm run dev
```

Open:
- Public Verification Lookup: `http://localhost:5173/`
- Sample Product Verification Page (`BIO 330`): `http://localhost:5173/product/SAMF-143-0001`
- Admin Login: `http://localhost:5173/admin/login`

---

## 5. Default Admin Login

On first startup, the database seeds an initial admin account from `server/.env`:
- **Email:** `admin@starbizagrotech.com`
- **Password:** `Admin@12345`

Change the password immediately after logging in via **Admin Dashboard → Settings → Change Admin Password**.

---

## 6. Database Setup (PostgreSQL for Production)

1. Create a PostgreSQL database (e.g. `agri_qr_db`).
2. Set `DB_CLIENT=postgres` and `DATABASE_URL=postgresql://...` in `server/.env`.
3. Start the server (`npm start`) or run `npm run seed`. The server automatically creates all 10 relational tables from `server/src/db/schema.postgres.sql` (`admin_users`, `companies`, `products`, `product_compositions`, `product_specifications`, `crop_recommendations`, `safety_information`, `qr_codes`, `scan_records`, `app_settings`).

---

## 7. Production Deployment

### Option A: Deploy to Render (Recommended — Included `render.yaml`)
1. Push this repository to **GitHub** (or GitLab).
2. In Render Dashboard, click **New → Blueprint** and select your repository (`render.yaml` is already configured with a PostgreSQL database + Node Web Service).
3. In the Render prompt, enter:
   - `ADMIN_PASSWORD` (your production admin password)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (recommended for persistent image storage)
4. Once deployed, open `https://<your-app>.onrender.com/admin/login`, go to **Settings**, and confirm **Permanent Public Base URL** matches your live HTTPS URL (or your custom domain) with *"Update stored public URLs for existing QR codes"* checked.

### Option B: Deploy to Railway / Docker / VPS
1. **Build command:** `npm run build:prod`
2. **Start command:** `npm start`
3. Or use the included `Dockerfile`:
   ```bash
   docker build -t agri-qr-verification .
   docker run -p 5000:5000 --env-file server/.env agri-qr-verification
   ```
4. Set `NODE_ENV=production`, `PUBLIC_APP_URL=https://yourdomain.com`, `CLIENT_ORIGIN=https://yourdomain.com`, `DB_CLIENT=postgres`, `DB_SSL=true`, `DATABASE_URL=...`, `JWT_SECRET`, `IP_HASH_SALT`, and `CLOUDINARY_*` environment variables.
5. In **Admin → Settings**, verify **Permanent Public Base URL** matches your HTTPS domain before printing packaging QR labels.
