# PRODUCT — Medgrid ERP

- **Product**: Single-store Medical Store ERP web application (Jodhpur, Rajasthan).
- **Surface Mode**: `Operate` — clinical pharmacy operations, POS billing, batch inventory, supplier purchasing, and audit reporting.
- **Roles**:
  - **Admin**: Full access (master data, purchases, stock adjustments, user accounts, settings, financial KPIs, CSV reports).
  - **Staff / Pharmacist**: Medicine & batch lookup, inventory alerts, FEFO sales billing, invoice printing. No financial totals or admin mutations.
- **Core Truth**:
  - All prices in INR (`₹`, stored in integer paise) with per-medicine GST (`0%`, `5%`, `12%`, `18%`) split into CGST + SGST.
  - Expiry boundary: IST (`Asia/Kolkata`), expired when `expiry_date < today`.
  - FEFO allocation: earliest-expiring valid batches prioritized; expired or inactive stock never sold.
