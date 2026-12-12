# Gurusthan Connect — Railway Deployment & Security Checklist

## 1. Service Topology (Single Railway Project)
1. **PostgreSQL Service** — Managed Railway PostgreSQL database.
2. **Backend Service (`api`)** — Root `/`, builds `@gurusthan/shared` + `@gurusthan/api`.
   - **Build Command:** `npm ci && npx prisma generate --schema=prisma/schema.prisma && npm run build:api`
   - **Start Command:** `npx prisma migrate deploy --schema=prisma/schema.prisma && npm run start:api`
   - **Health Check:** `GET /health`
3. **Frontend Service (`web`)** — Root `/`, builds `@gurusthan/shared` + `@gurusthan/web`.
   - **Build Command:** `npm ci && npm run build`
   - **Start Command:** `npm run start`
   - **Health Check:** `GET /`

## 2. Environment Variables Checklist (Names Only)

### `api` Service (Backend-Only Secrets)
- `NODE_ENV=production`
- `PORT` (assigned by Railway; default `4000`)
- `HOST=0.0.0.0`
- `DATABASE_URL` (runtime least-privilege connection string)
- `DIRECT_URL` (owner connection for `prisma migrate deploy`)
- `OTP_PEPPER_V1` (64-char hex secret)
- `SESSION_SECRET` (64-char hex secret)
- `FINANCIAL_ENCRYPTION_KEY` (64-char hex 256-bit AES key)
- `CORS_ORIGIN` (`https://<your-web-domain>`)
- `ALLOW_HTTP_COOKIE=false` (omit or `false` in production TLS)
- `SMS_PROVIDER_ACTIVE` (`true` once live SMS gateway credentials are configured)

### `web` Service (No Database Secrets)
- `NODE_ENV=production`
- `API_INTERNAL_URL` (server-side proxy target, e.g. `http://api.railway.internal:4000`)

## 3. Media Storage Strategy
- Static brand imagery remains in `apps/web/public/images/**`.
- Any future user-uploaded media (event banners, receipts) must use external object storage (S3 / Cloudflare R2 / Railway Bucket) rather than container local filesystem.
