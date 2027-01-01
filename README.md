# Medgrid — Medical Store ERP System

Academic Project-II (B.Tech CSE, JIET, 2026–27) built from [Medical_Store_ERP_SRS.pdf](./Medical_Store_ERP_SRS.pdf).

## Stack (100% Free-Tier Deployment)
- **Frontend & API**: Next.js 15 App Router (TypeScript, Tailwind CSS v4) — hosted on **Vercel**
- **Database**: **Neon PostgreSQL** (free tier) + **Drizzle ORM** (`@neondatabase/serverless` WebSocket `Pool` for interactive ACID transactions and `SELECT ... FOR UPDATE` row-level locks)
- **Auth**: `bcryptjs` password hashing + `jose` HS256 `HttpOnly` session cookies

## Documented Domain Rules (SRS §5.2 & §7.1)
1. **Expiry Boundary**: Store timezone is **IST (`Asia/Kolkata`, UTC+05:30)**. A batch is considered **expired** when `expiry_date < todayIST()`. It remains saleable through its listed expiry day and is blocked starting 00:00 IST the next day.
2. **INR Precision & GST**: All monetary values are stored in integer **paise** (`1 INR = 100 paise`) exclusive of GST. Each medicine carries a GST slab (`0%`, `5%`, `12%`, `18%`), split evenly into **CGST** and **SGST** on tax invoices.
3. **FEFO Allocation**: Sales automatically prioritize the earliest-expiring valid batch and support multi-batch allocation.
4. **Idempotency & Concurrency**: Every purchase and sale carries a unique `request_ref` and locks batch rows with `SELECT ... FOR UPDATE` in deterministic ascending ID order to prevent duplicate posting and concurrent overselling.

## Local Setup
1. Copy `.env.example` to `.env.local` and set `DATABASE_URL` and `JWT_SECRET`.
2. Install dependencies locally: `npm install`
3. Push schema to Neon: `npx drizzle-kit push`
4. Seed demo data: `npx tsx --env-file=.env.local src/db/seed.ts`
5. Start dev server: `npm run dev`

### Demo Accounts
- **Admin**: `admin@medgrid.in` / `Admin@123`
- **Staff**: `staff@medgrid.in` / `Staff@123`

## Backup & Recovery (NFR-06)
- Neon supports instant **point-in-time branches/snapshots** from the Neon Console.
- Logical SQL backup & restore:
  ```bash
  pg_dump "$DATABASE_URL" --no-owner --no-acl > backup.sql
  psql "$DATABASE_URL" < backup.sql
  ```

## Vercel Deployment
1. Provision a **Neon PostgreSQL** database (pooled connection string with `?sslmode=require`).
2. Apply migrations to Neon from your machine (with `DATABASE_URL` set in your shell or `.env.local`):
   ```bash
   npx drizzle-kit migrate
   npx tsx --env-file=.env.local src/db/seed.ts
   ```
   *(Or use `npx drizzle-kit push` for a fresh database directly from `src/db/schema.ts`.)*
3. Import this GitHub repository into **Vercel** (framework preset: **Next.js** — auto-detected).
4. Configure Environment Variables in **Vercel → Project Settings → Environment Variables**:
   - `DATABASE_URL` — Neon pooled PostgreSQL connection string (**do not** use `pglite://` on Vercel)
   - `JWT_SECRET` — random secret string (min 16 chars; recommended 64 hex chars via `openssl rand -hex 32`)
   - `GEMINI_API_KEY` — optional; enables Medgrid Copilot (`/api/assistant/chat`)
5. Deploy and verify `https://<your-app>.vercel.app/api/health` returns `{"ok":true,"service":"medgrid-erp"}`.
