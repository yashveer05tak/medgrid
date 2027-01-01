# DESIGN — Medgrid ERP

## Aesthetic Direction
Restrained clinical pharmacy ledger. High-contrast ink on warm alabaster paper, crisp 1px borders (single elevation rule), zero decorative gradients, zero glassmorphism, and consistent `lucide-react` 1.5px stroke icons.

## Color Tokens
- `--bg-canvas`: `#F8F9F7` (warm alabaster)
- `--bg-sidebar`: `#F1F4F1` (cool clinical slate)
- `--bg-surface`: `#FFFFFF`
- `--border-subtle`: `#E2E6E1`
- `--border-strong`: `#C5CCC4`
- `--ink-primary`: `#141C17`
- `--ink-secondary`: `#4A5850`
- `--accent-primary`: `#0D6E4E` (clinical emerald)
- `--accent-hover`: `#09553C`
- `--status-danger`: `#B91C1C` / `#FEF2F2` (expired / error)
- `--status-warning`: `#B45309` / `#FFFBEB` (near-expiry / low-stock)
- `--status-success`: `#0D6E4E` / `#ECFDF5` (valid / confirmed)

## Typography & Numerals
- Primary font: `Plus Jakarta Sans` (fixed `rem` scale, no fluid clamp headings).
- All prices, quantities, batch numbers, invoice numbers, and dates use `font-variant-numeric: tabular-nums`.
- No eyebrows/kickers above headings.
