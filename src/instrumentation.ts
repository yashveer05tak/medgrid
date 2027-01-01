export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { sql } = await import("drizzle-orm");
      const { getDb } = await import("@/db");
      const db = getDb();
      await db.execute(sql`SELECT 1`);
      // Idempotent additive columns for customer delivery profiles
      await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT ''`);
      await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS address_line text NOT NULL DEFAULT ''`);
      await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT ''`);
      await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT ''`);
      await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS pincode text NOT NULL DEFAULT ''`);
    } catch (err) {
      console.warn("DB warmup skipped:", err);
    }
  }
}
