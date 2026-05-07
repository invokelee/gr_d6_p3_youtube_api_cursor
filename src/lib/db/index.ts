import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  sqlite?: Database.Database;
  db?: ReturnType<typeof drizzle<typeof schema>>;
};

function resolveSqlitePath(): string {
  const url = process.env.DATABASE_URL ?? "file:./data/local.db";
  if (url.startsWith("file:")) {
    return url.slice("file:".length);
  }
  return url;
}

function createDb() {
  const path = resolveSqlitePath();
  mkdirSync(dirname(path), { recursive: true });
  const sqlite = new Database(path);
  sqlite.pragma("journal_mode = WAL");
  const db = drizzle(sqlite, { schema });
  return { sqlite, db };
}

export function getDb() {
  if (!globalForDb.db || !globalForDb.sqlite) {
    const { sqlite, db } = createDb();
    globalForDb.sqlite = sqlite;
    globalForDb.db = db;
  }
  return globalForDb.db;
}

export * from "./schema";
