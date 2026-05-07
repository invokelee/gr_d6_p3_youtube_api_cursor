import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Placeholder for `drizzle-kit generate` when DATABASE_URL is unset; use a real URL for push/migrate.
    url:
      process.env.DATABASE_URL ??
      "postgresql://127.0.0.1:5432/postgres",
  },
});
