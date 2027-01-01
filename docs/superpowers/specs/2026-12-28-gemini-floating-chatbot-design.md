# Medgrid — Floating Gemini Store & Medical Assistant Design

**Date:** 2026-12-28  
**Approved Design (with user refinement):** Floating animated bottom-right bubble -> Live streaming chat window

## 1. UX & Visual Design
- **Floating Trigger Bubble:** Fixed bottom-right (`no-print`), deep pharmacy-emerald clinical badge with subtle breathing ring (`prefers-reduced-motion` safe) and unread/status dot.
- **Floating Chat Window:** Opens anchored above the bottom-right bubble (~390px wide desktop, full-width sheet on mobile), clear header (`Medgrid Copilot`), reset chat button, close button, scrollable transcript, and **pre-written quick prompt pills** shown on welcome + toggleable/compact chips.
- **Live Thinking & Streaming Feedback:**
  - Shows real-time status phases (`Thinking...`, `Checking stock & FEFO batches...`, `Reading invoices...`) while Gemini executes server tool calls, then streams the answer text live chunk-by-chunk as Server-Sent Events (`text/event-stream`).
  - Uses plain structured formatting (bold labels, bullet points, rupee amounts, tabular batch/expiry details) and a subtle pharmacist disclaimer on medical advice.

## 2. Backend Architecture (`POST /api/assistant/chat`)
- **SDK / Transport:** Official `@google/genai` installed locally inside `D:\Python\yashu` (`gemini-2.5-flash` with live streaming + `thinkingConfig` + function declarations).
- **Live Store Grounding Tools (RBAC-enforced via `requireAuth()`):**
  1. `search_medicines`: Query active catalog & FEFO batches (saleable qty, nearest expiry, selling price, GST slab).
  2. `get_store_alerts`: Expired batches, near-expiry batches, and low-stock medicines.
  3. `lookup_invoices`: Search recent bills or exact `invoiceNo` (`SM-...`); staff see only bills they created, admins see all bills & totals.
  4. `get_store_summary`: Operational counts & today's summary (financial totals restricted to `admin` per FR-23).
- **Security & Configuration:**
  - Reads `process.env.GEMINI_API_KEY` exclusively on the server (never leaked to client bundles).
  - User pastes key in `D:\Python\yashu\.env.local` as `GEMINI_API_KEY="..."` (and `.env.example` documents it for Vercel).
  - If `GEMINI_API_KEY` is missing/blank, the endpoint returns a clear `503` / friendly setup guide telling the user where to paste the key.
