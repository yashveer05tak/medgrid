import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

async function main() {
  const url = process.env.DATABASE_URL ?? "pglite://./.pglite-data";
  const rawPath = url.replace("pglite://", "") || "./.pglite-data";
  const dataDir = path.resolve(process.cwd(), rawPath);
  fs.mkdirSync(dataDir, { recursive: true });

  const client = new PGlite(dataDir);
  const check = await client.query<{ exists: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users') AS exists`
  );

  if (check.rows[0]?.exists) {
    console.log("Local PGlite schema already exists.");
    await client.close();
    return;
  }

  const sqlPath = path.resolve(process.cwd(), "drizzle/0000_remarkable_the_leader.sql");
  const rawSql = fs.readFileSync(sqlPath, "utf8");
  const statements = rawSql
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const stmt of statements) {
    await client.exec(stmt);
  }

  console.log(`Applied ${statements.length} DDL statements to local PGlite at ${dataDir}`);
  await client.close();
}

main().catch((err) => {
  console.error("Local migration failed:", err);
  process.exit(1);
});
