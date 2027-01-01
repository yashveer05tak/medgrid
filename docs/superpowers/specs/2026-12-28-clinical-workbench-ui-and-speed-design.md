# Medgrid — Clinical Workbench UI & Instant-Speed Design

**Date:** 2026-12-28  
**Chosen Approach:** Approach 1 — Clinical Workbench + Pre-warmed Local Engine

## 1. Intent & Why
The initial UI is functional but visually bare (flat bordered white boxes, no charts or visual hierarchy, no keyboard command/POS flow), and local usage feels sluggish because:
1. `next/font/google` attempts external font fetches in an offline/local setup.
2. `PGlite` cold-starts its WASM engine on the first incoming request.
3. `getSessionUser()` queries the `users` table on every page navigation despite a signed HS256 JWT cookie.
4. POS search (`/billing`) and inventory pages wait on debounced network round-trips for every keystroke and batch click.
5. Running `next dev` compiles each route on demand on Windows.

## 2. Goals, Non-Goals, Anti-Goals
- **Goals:**
  - Distinctive **Clinical Workbench** visual identity: deep forest-obsidian navigation rail (`#0F241D`), crisp `#F6F8F7` workspace canvas, pharmacy emerald (`#15803D`) + clinical blue (`#0369A1`) accents, locally bundled **Figtree** + **JetBrains Mono** typography.
  - Rich operational dashboard: 7-day Sales vs. Purchases SVG chart, Expiry Horizon stacked bar (Expired / ≤30d / ≤60d / Healthy), actionable restock & expiry queues, and a global `Ctrl+K` command palette.
  - Split-pane keyboard-first **POS Terminal** (`/billing`): instant `0ms` client-side search over a preloaded catalog, live FEFO batch preview, `F2`/`Enter` shortcuts, and optimistic cart updates.
  - Sub-50ms server responses locally via PGlite boot pre-warming, stateless JWT verification, and one-shot catalog hydration.
- **Non-Goals:**
  - Changing Postgres schema, GST/paise arithmetic, FEFO rules, or RBAC permissions.
  - External cloud/internet dependencies.
- **Anti-Goals:**
  - No AI-slop aesthetics (no gradient headlines, no all-caps eyebrows above titles, no emoji icons, no identical shadow cards everywhere).
  - No external font CDNs.

## 3. Approaches Considered
1. **Clinical Workbench + Pre-warmed Local Engine (Selected):** Light high-craft workspace with dark forest sidebar, SVG analytics, `Ctrl+K` command palette, local `@fontsource` fonts, `instrumentation.ts` PGlite warm-up, stateless JWT auth, and client-cached POS catalog. Best balance of pharmacy counter readability, printable A4 invoice consistency, and instant speed.
2. **Dark Pharmacy Terminal:** High-contrast dark mode (`#0B1215`). Rejected because bright pharmacy counter lighting causes glare and creates a harsh jump to white A4 printouts.
3. **Incremental Polish Only:** Keeping current card layout and only fixing latency. Rejected because it does not deliver a ground-up visual overhaul.

## 4. Architecture & Decisions
- **Local Fonts:** Install `@fontsource/figtree` and `@fontsource/jetbrains-mono` locally inside `D:\Python\yashu`; remove `next/font/google`.
- **Boot Warm-up:** Add `src/instrumentation.ts` (`register()`) to initialize `getDb()` and run `SELECT 1` on Node runtime startup.
- **Stateless Auth:** `getSessionUser()` verifies the HS256 JWT (`id`, `name`, `email`, `role`) without a DB query per page render; `/api/auth/login` and `/api/users` continue checking `users.active` in Postgres.
- **Instant Catalog & Command Palette:** Add `GET /api/medicines/catalog` returning active medicines + saleable batches in one query; hydrate a lightweight client store used by both `/billing` POS and `Ctrl+K` Quick Jump.
- **UI Overhaul:** Redesign `globals.css`, `primitives.tsx`, `AppShell.tsx`, `login/page.tsx`, `(app)/page.tsx` (with custom zero-dependency SVG charts), `billing/page.tsx`, `inventory/page.tsx`, `alerts/page.tsx`, `invoices/page.tsx`, `purchases/page.tsx`, `suppliers/page.tsx`, `ledger/page.tsx`, `reports/page.tsx`, and `settings/page.tsx`.
