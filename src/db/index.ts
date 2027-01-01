import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import ws from "ws";
import * as schema from "./schema";

neonConfig.webSocketConstructor = ws;

export type DbClient = ReturnType<typeof drizzlePglite<typeof schema>>;

declare global {
  // eslint-disable-next-line no-var
  var __neonPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __pgliteClient: PGlite | undefined;
  // eslint-disable-next-line no-var
  var __drizzleDb: DbClient | undefined;
}

function isLocalPglite(url: string): boolean {
  return url.startsWith("pglite://");
}

function getPgliteClient(url: string): PGlite {
  if (process.env.VERCEL) {
    throw new Error(
      "PGlite (pglite://) cannot be used on Vercel serverless functions. Set DATABASE_URL to a PostgreSQL connection string (e.g. Neon)."
    );
  }
  if (!globalThis.__pgliteClient) {
    const rawPath = url.replace("pglite://", "") || "./.pglite-data";
    const resolved = path.resolve(process.cwd(), rawPath);
    fs.mkdirSync(resolved, { recursive: true });
    globalThis.__pgliteClient = new PGlite(resolved);
  }
  return globalThis.__pgliteClient;
}

export function getPool(): { end: () => Promise<void> } {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL environment variable is not set");
  }
  if (isLocalPglite(url)) {
    const client = getPgliteClient(url);
    return {
      end: async () => {
        await client.close();
        globalThis.__pgliteClient = undefined;
        globalThis.__drizzleDb = undefined;
      },
    };
  }
  if (!globalThis.__neonPool) {
    globalThis.__neonPool = new Pool({ connectionString: url });
  }
  return globalThis.__neonPool;
}

export function getDb(): DbClient {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL environment variable is not set");
  }
  if (!globalThis.__drizzleDb) {
    if (isLocalPglite(url)) {
      const client = getPgliteClient(url);
      globalThis.__drizzleDb = drizzlePglite(client, { schema });
    } else {
      if (!globalThis.__neonPool) {
        globalThis.__neonPool = new Pool({ connectionString: url });
      }
      globalThis.__drizzleDb = drizzleNeon(globalThis.__neonPool, {
        schema,
      }) as unknown as DbClient;
    }
  }
  return globalThis.__drizzleDb;
}

export const db: DbClient = new Proxy({} as DbClient, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
