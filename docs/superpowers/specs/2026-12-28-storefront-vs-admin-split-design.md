# Storefront Website (`/`) vs. Admin Console (`/admin`) Design

**Date:** 2026-12-28  
**Approved Approach:** Approach 1 — Clear separation between Customer / End-User Storefront (`/`) and Admin Backoffice (`/admin`).

## Summary
- **End Users / Staff (e.g., `Nikhil Kachhwaha`):**
  - Logging in redirects to `/` — a real, clean pharmacy storefront website with a white top navbar, NO dark ERP sidebar, NO KPI tiles, and NO charts.
  - `/` features an instant search bar, category filter chips, responsive medicine product grid (name, strength, manufacturer, unit pack, GST slab, price, stock status, nearest expiry), and a **slide-out Shopping Bag drawer** using automatic FEFO allocation and `0%` self-discount checkout via `POST /api/sales`, printing GST bills at `/invoices/[id]`.
  - Every page a non-admin visits (`/`, `/invoices`, `/invoices/[id]`, `/inventory`, `/billing`) stays inside the light `StorefrontShell` top-navbar layout.
  - Attempting to visit `/admin` redirects non-admins to `/`.
- **Admins (`admin@medgrid.in`):**
  - Logging in redirects to `/admin` — the dark forest-obsidian ERP backoffice with KPIs, 7-day Sales vs. Purchases chart, Batch Expiry Horizon, Expiry & Reorder queues, Purchases, Suppliers, Stock Ledger, Reports, and Settings.
  - Sidebar includes a **View Storefront** link to `/` so admins can preview the customer site anytime (rendering inside `StorefrontShell` with an **Admin Console** return button in the top bar).
- **Shared Assistant:** Floating animated **Medgrid Copilot** bubble remains available on both surfaces (bottom-right, `.no-print`).
