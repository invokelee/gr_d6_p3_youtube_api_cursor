import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForPg = globalThis as unknown as {
  pgPool?: Pool;
};

function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Use a PostgreSQL connection string (postgresql://...)",
    );
  }
  if (!url.startsWith("postgres")) {
    throw new Error(
      "DATABASE_URL must be a PostgreSQL URL (postgresql:// or postgres://)",
    );
  }
  return url;
}

/**
 * Returns Drizzle ORM instance backed by `pg` Pool (PostgreSQL only).
 * Suitable for Vercel serverless — reuse pool via global in dev HMR.
 */
export async function getDb() {
  const connectionString = requireDatabaseUrl();
  if (!globalForPg.pgPool) {
    globalForPg.pgPool = new Pool({
      connectionString,
      max: Number(process.env.PG_POOL_MAX ?? 10),
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return drizzle(globalForPg.pgPool, { schema });
}

export * from "./schema";
