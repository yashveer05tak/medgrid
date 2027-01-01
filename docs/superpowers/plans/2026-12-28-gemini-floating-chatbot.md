# Gemini Floating Pharmacy & Billing Chatbot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a floating bottom-right animated Gemini assistant bubble to **Medgrid** that opens a live streaming chat window with real-time thinking & tool-activity indicators, pre-written quick prompts, and RBAC-enforced access to live store inventory, FEFO batches, alerts, and bills.

**Architecture:** A server-only streaming endpoint (`POST /api/assistant/chat`) wraps `@google/genai` (`gemini-2.5-flash` with `includeThoughts: true` and read-only ERP function declarations) behind `requireAuth()`, translating model reasoning, tool calls, and text chunks into Server-Sent Events (`text/event-stream`). A global `.no-print` floating widget (`AssistantWidget`) mounted inside `AppShell` handles the animated launcher bubble, pre-written prompt chips, collapsible live thinking panel, and streamed markdown-light replies.

**Architecture Diagram:**

```mermaid
graph LR
    A[AppShell] --> B[AssistantWidget Floating Bubble]
    B -->|POST /api/assistant/chat| C[API Route + requireAuth]
    C -->|Gemini Function Calls| D[Assistant ERP Tools]
    D -->|RBAC-scoped Drizzle SQL| E[(PGlite / Neon Postgres)]
    C -->|generateContentStream + thinkingConfig| F[Gemini 2.5 Flash]
    C -->|SSE: thinking / status / delta / done| B
```

**Tech Stack:** Next.js 15 App Router, `@google/genai`, Drizzle ORM (`PGlite` / Neon), TypeScript, Tailwind CSS v4, Vitest.

**Spec:** [2026-12-28-gemini-floating-chatbot-design.md](file:///D:/Python/yashu/docs/superpowers/specs/2026-12-28-gemini-floating-chatbot-design.md)

## Global Constraints
- Read `GEMINI_API_KEY` exclusively on the server (`process.env.GEMINI_API_KEY`); never expose it to client bundles.
- Install `@google/genai` locally inside `D:\Python\yashu` using `--cache D:\Python\yashu\.npm-cache`.
- Enforce FR-23 RBAC in every tool: `staff` must never receive revenue/purchase totals or other users' invoices.
- Never print the floating bubble or chat window on A4 invoices (`.no-print`).
- Respect `prefers-reduced-motion` on all bubble/thinking animations.

## Review Focus
- Missing or placeholder `GEMINI_API_KEY`: returns clean `503` JSON with exact `.env.local` setup instructions rather than a raw stack trace.
- `staff` user asking "what is today's total sales revenue?" or requesting another user's invoice: tool enforces role scope (`salesPaise: null` / `createdBy = user.id`).
- Concurrent / multi-turn tool call loop: capped at max 4 tool rounds so malformed loops cannot run indefinitely.
- Empty or oversized message payload (`messages.length === 0` or > 30 messages / > 2000 chars): rejected with `400` Zod validation error.
- Offline DNS or Gemini API error mid-stream: emits structured `event: error` SSE frame so the UI clears its loading state cleanly.

---

### Task 1: Store ERP Tooling & Environment Setup

**Files:**
- Modify: `package.json`, `.env.example`, `.env.local`
- Create: `src/services/assistant-tools.ts`
- Test: `tests/assistant-tools.test.ts`

**Interfaces:**
- Consumes: `db` (`@/db`), `SessionUser` (`@/lib/auth`), `getAlerts`, `getDashboardSummary` (`@/services/reports`)
- Produces: `ASSISTANT_TOOL_DECLARATIONS`, `executeAssistantTool(db: DbClient, user: SessionUser, name: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>`

- [ ] **Step 1: Install `@google/genai` locally & configure env files**

Run: `npm.cmd install --cache D:\Python\yashu\.npm-cache @google/genai`
Add `GEMINI_API_KEY=""` with setup comment to [.env.example](file:///D:/Python/yashu/.env.example) and [.env.local](file:///D:/Python/yashu/.env.local).

- [ ] **Step 2: Write failing tests for RBAC-scoped assistant tools**

Create [tests/assistant-tools.test.ts](file:///D:/Python/yashu/tests/assistant-tools.test.ts) verifying:
- `search_medicines` returns matching medicine batches, FEFO order, and GST slab without exposing cost prices to `staff`.
- `get_store_summary` returns `financials: null` for `staff` and full totals for `admin`.
- `lookup_invoices` filters to `createdBy = user.id` for `staff` while returning store-wide results for `admin`.
- Unknown tool name returns `{ error: "Unknown tool" }`.

- [ ] **Step 3: Run test to verify it fails**

Run: `npm.cmd run test -- tests/assistant-tools.test.ts`
Expected: FAIL (`Cannot find module '@/services/assistant-tools'`).

- [ ] **Step 4: Implement `src/services/assistant-tools.ts`**

Implement `ASSISTANT_TOOL_DECLARATIONS` (`search_medicines`, `get_store_alerts`, `lookup_invoices`, `get_store_summary`) using `@google/genai` `Type`, plus `executeAssistantTool` applying `user.role` & `user.id` scoping.

- [ ] **Step 5: Run tests to verify pass & commit**

Run: `npm.cmd run test -- tests/assistant-tools.test.ts`
Expected: PASS.
Commit: `feat: add RBAC-enforced Gemini ERP assistant tools and env config`

---

### Task 2: Streaming Gemini Chat Route (`POST /api/assistant/chat`)

**Files:**
- Create: `src/app/api/assistant/chat/route.ts`
- Modify: `src/lib/validators.ts` (add `assistantChatSchema`)
- Test: `tests/assistant-route.test.ts`

**Interfaces:**
- Consumes: `requireAuth` (`@/lib/auth`), `ASSISTANT_TOOL_DECLARATIONS`, `executeAssistantTool` (`@/services/assistant-tools`)
- Produces: SSE stream (`text/event-stream`) with events: `thinking`, `status`, `delta`, `done`, `error`

- [ ] **Step 1: Write failing route tests**

Create [tests/assistant-route.test.ts](file:///D:/Python/yashu/tests/assistant-route.test.ts) testing:
- Unauthenticated `POST` returns `401`.
- Missing `GEMINI_API_KEY` returns `503` with `.env.local` instructions.
- Invalid body (`{ messages: [] }`) returns `400`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd run test -- tests/assistant-route.test.ts`
Expected: FAIL (`Cannot find module '@/app/api/assistant/chat/route'`).

- [ ] **Step 3: Add `assistantChatSchema` and implement `POST /api/assistant/chat`**

In `src/lib/validators.ts`, validate bounded conversation history (`1..30` turns, `role: "user" | "model"`, `text: 1..2000`).
In `src/app/api/assistant/chat/route.ts`, call `ai.models.generateContentStream` (`model: "gemini-2.5-flash"`, `thinkingConfig: { includeThoughts: true, thinkingBudget: 1024 }`, system instruction enforcing factual live-DB checks + pharmacist disclaimer), execute up to 4 tool-call rounds emitting `event: thinking`, `event: status`, and `event: delta` SSE frames cleanly.

- [ ] **Step 4: Run test to verify pass & commit**

Run: `npm.cmd run test -- tests/assistant-route.test.ts`
Expected: PASS.
Commit: `feat: add streaming Gemini SSE assistant route with tool calling`

---

### Task 3: Floating Animated Bubble & Live Chat Window (`AssistantWidget`)

**Files:**
- Create: `src/components/assistant/AssistantWidget.tsx`
- Modify: `src/components/shell/AppShell.tsx`
- Modify: `src/app/globals.css` (optional subtle ring animation with `prefers-reduced-motion`)

**Interfaces:**
- Consumes: `POST /api/assistant/chat` SSE stream, `role: "admin" | "staff"` from `AppShell`
- Produces: Bottom-right `.no-print` animated floating bubble + live streaming chat popup (`w-[390px]`, pre-written prompt chips, collapsible live thinking log, inline setup notice if API key missing)

- [ ] **Step 1: Build `src/components/assistant/AssistantWidget.tsx`**

Include:
- Animated floating bottom-right trigger button (pharmacy emerald badge with subtle sonar ring when closed, keyboard toggle `Alt+/`).
- Pop-up chat window (`.no-print`, fixed bottom-right above trigger, responsive on narrow viewports) with role-aware pre-written prompt pills (`"Check low stock & near-expiry alerts"`, `"Stock & FEFO batch for Dolo 650"`, `"Explain invoice & GST breakdown"`, `"Drug interaction / usage guidance"`).
- Live thinking pill + expandable thought trace (`thinking` & `status` SSE events) while streaming tokens into the active reply bubble.
- Graceful missing-key banner telling the user to paste `GEMINI_API_KEY` into `D:\Python\yashu\.env.local` and restart the server.

- [ ] **Step 2: Mount `AssistantWidget` in `src/components/shell/AppShell.tsx`**

Pass `user.role` and render `<AssistantWidget role={user.role} />` inside `AppShell`.

- [ ] **Step 3: Full verification & commit**

Run:
- `npm.cmd run typecheck`
- `npm.cmd run test` (with `.env.local` loaded)
- `npm.cmd run build`
Expected: `0` TS errors, all tests passing, production build `27/27` routes green.
Commit: `feat: add floating animated Gemini assistant widget to AppShell`
