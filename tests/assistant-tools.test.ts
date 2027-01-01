import { describe, expect, it, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { db, getPool } from "@/db";
import { users } from "@/db/schema";
import {
  ASSISTANT_TOOL_DECLARATIONS,
  executeAssistantTool,
} from "@/services/assistant-tools";

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("Medgrid Copilot Assistant Tools (RBAC & Live Queries)", () => {
  afterAll(async () => {
    await getPool().end();
  });

  it("declares the four read-only ERP tools", () => {
    const names = ASSISTANT_TOOL_DECLARATIONS.map((t) => t.name);
    expect(names).toEqual([
      "search_medicines",
      "get_store_alerts",
      "lookup_invoices",
      "get_store_summary",
    ]);
  });

  it("search_medicines hides purchase costPaise from staff and returns FEFO batch details", async () => {
    const [staff] = await db.select().from(users).where(eq(users.role, "staff")).limit(1);
    const [admin] = await db.select().from(users).where(eq(users.role, "admin")).limit(1);
    expect(staff).toBeTruthy();
    expect(admin).toBeTruthy();

    const staffRes = await executeAssistantTool(
      db,
      { id: staff.id, name: staff.name, email: staff.email, role: "staff" },
      "search_medicines",
      { query: "Dolo" }
    );
    const staffItems = staffRes.items as Array<{
      name: string;
      batches: Array<Record<string, unknown>>;
    }>;
    expect(staffItems.length).toBeGreaterThan(0);
    if (staffItems[0].batches.length > 0) {
      expect(staffItems[0].batches[0]).not.toHaveProperty("costPaise");
      expect(staffItems[0].batches[0]).not.toHaveProperty("costINR");
      expect(staffItems[0].batches[0]).toHaveProperty("salePriceINR");
    }

    const adminRes = await executeAssistantTool(
      db,
      { id: admin.id, name: admin.name, email: admin.email, role: "admin" },
      "search_medicines",
      { query: "Dolo" }
    );
    const adminItems = adminRes.items as Array<{
      name: string;
      batches: Array<Record<string, unknown>>;
    }>;
    if (adminItems[0].batches.length > 0) {
      expect(adminItems[0].batches[0]).toHaveProperty("costINR");
    }
  });

  it("get_store_summary enforces FR-23 RBAC by nullifying financials for staff", async () => {
    const [staff] = await db.select().from(users).where(eq(users.role, "staff")).limit(1);
    const [admin] = await db.select().from(users).where(eq(users.role, "admin")).limit(1);

    const staffSummary = await executeAssistantTool(
      db,
      { id: staff.id, name: staff.name, email: staff.email, role: "staff" },
      "get_store_summary",
      {}
    );
    expect(staffSummary.financials).toBeNull();

    const adminSummary = await executeAssistantTool(
      db,
      { id: admin.id, name: admin.name, email: admin.email, role: "admin" },
      "get_store_summary",
      {}
    );
    expect(adminSummary.financials).not.toBeNull();
  });

  it("lookup_invoices scopes results to createdBy for staff and excludes admin invoices", async () => {
    const [staff] = await db.select().from(users).where(eq(users.role, "staff")).limit(1);
    const [admin] = await db.select().from(users).where(eq(users.role, "admin")).limit(1);
    const adminInvoices = await executeAssistantTool(
      db,
      { id: admin.id, name: admin.name, email: admin.email, role: "admin" },
      "lookup_invoices",
      { limit: 15 }
    );
    const adminOnly = (adminInvoices.invoices as Array<{ invoiceNo: string; createdById: string }>).find(
      (inv) => inv.createdById === admin.id
    );

    const res = await executeAssistantTool(
      db,
      { id: staff.id, name: staff.name, email: staff.email, role: "staff" },
      "lookup_invoices",
      adminOnly ? { query: adminOnly.invoiceNo, limit: 10 } : { limit: 10 }
    );
    const invoices = res.invoices as Array<{ createdById: string }>;
    if (adminOnly) {
      expect(invoices).toHaveLength(0);
    }
    for (const inv of invoices) {
      expect(inv.createdById).toBe(staff.id);
    }
  });

  it("returns explicit error object for unknown tool calls", async () => {
    const [staff] = await db.select().from(users).where(eq(users.role, "staff")).limit(1);
    const res = await executeAssistantTool(
      db,
      { id: staff.id, name: staff.name, email: staff.email, role: "staff" },
      "drop_all_tables",
      {}
    );
    expect(res).toEqual({ error: "Unknown tool: drop_all_tables" });
  });
});
