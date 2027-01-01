import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

async function main() {
  const url = process.env.DATABASE_URL ?? "pglite://./.pglite-data";
  const rawPath = url.replace("pglite://", "") || "./.pglite-data";
  const dataDir = path.resolve(process.cwd(), rawPath);
  fs.mkdirSync(dataDir, { recursive: true });

  const client = new PGlite(dataDir);
  await client.exec(`
    CREATE TABLE IF NOT EXISTS "__local_migrations" (
      "tag" text PRIMARY KEY,
      "applied_at" timestamp with time zone DEFAULT now() NOT NULL
    )
  `);

  const appliedRes = await client.query<{ tag: string }>(
    `SELECT "tag" FROM "__local_migrations"`
  );
  const applied = new Set(appliedRes.rows.map((r) => r.tag));

  // Bootstrap tracking for pre-existing local databases created before journal tracking.
  if (applied.size === 0) {
    const usersTable = await client.query<{ exists: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users') AS exists`
    );
    if (usersTable.rows[0]?.exists) {
      await client.query(
        `INSERT INTO "__local_migrations" ("tag") VALUES ($1) ON CONFLICT DO NOTHING`,
        ["0000_remarkable_the_leader"]
      );
      applied.add("0000_remarkable_the_leader");

      const phoneCol = await client.query<{ exists: boolean }>(
        `SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'phone') AS exists`
      );
      if (phoneCol.rows[0]?.exists) {
        await client.query(
          `INSERT INTO "__local_migrations" ("tag") VALUES ($1) ON CONFLICT DO NOTHING`,
          ["0001_user_delivery_profile"]
        );
        applied.add("0001_user_delivery_profile");
      }
    }
  }

  const journalPath = path.resolve(process.cwd(), "drizzle/meta/_journal.json");
  const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
    entries: Array<{ tag: string }>;
  };

  let appliedCount = 0;
  for (const entry of journal.entries) {
    if (applied.has(entry.tag)) continue;
    const sqlPath = path.resolve(process.cwd(), `drizzle/${entry.tag}.sql`);
    const rawSql = fs.readFileSync(sqlPath, "utf8");
    const statements = rawSql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);

    for (const stmt of statements) {
      await client.exec(stmt);
    }
    await client.query(
      `INSERT INTO "__local_migrations" ("tag") VALUES ($1) ON CONFLICT DO NOTHING`,
      [entry.tag]
    );
    console.log(`Applied ${entry.tag} (${statements.length} statements)`);
    appliedCount += 1;
  }

  if (appliedCount === 0) {
    console.log("Local PGlite schema is up to date.");
  } else {
    console.log(`Applied ${appliedCount} migration(s) to local PGlite at ${dataDir}`);
  }
  await client.close();
}

main().catch((err) => {
  console.error("Local migration failed:", err);
  process.exit(1);
});
