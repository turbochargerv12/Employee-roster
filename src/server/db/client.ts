import "server-only";
import type { Database } from "./types";
import { connectPglite, connectPostgres } from "./connect";

// One connection pool per server instance (and one across dev hot reloads).
const g = globalThis as unknown as { __rosterDb?: Promise<Database> };

export function getDb(): Promise<Database> {
  if (!g.__rosterDb) {
    g.__rosterDb = connect().catch((err) => {
      g.__rosterDb = undefined; // let the next request retry
      throw err;
    });
  }
  return g.__rosterDb;
}

async function connect(): Promise<Database> {
  const url = process.env.DATABASE_URL;
  if (url) return connectPostgres(url);
  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Add a Postgres database (e.g. Neon) in Vercel → Storage.");
  }
  // Local development: embedded Postgres stored in ./.data, migrated on startup.
  return connectPglite(".data/pglite");
}
