import path from "node:path";
import fs from "node:fs";
import { defineConfig } from "prisma/config";

// The Prisma CLI does not read .env.local by itself; load it so migrations use the same login as the app.
if (fs.existsSync(path.join(__dirname, ".env.local"))) process.loadEnvFile(path.join(__dirname, ".env.local"));

/** DATABASE_URL, or one built from PG_USER / PG_PASSWORD / PG_HOST / PG_PORT / PG_DATABASE (passwords may contain any character). */
export function databaseUrl(): string {
  const e = process.env;
  if (e.DATABASE_URL) return e.DATABASE_URL;
  if (!e.PG_USER || !e.PG_DATABASE) return "postgresql://set-PG_USER-in-.env.local@localhost:5432/missing";
  const enc = encodeURIComponent;
  return `postgresql://${enc(e.PG_USER)}:${enc(e.PG_PASSWORD ?? "")}@${e.PG_HOST || "localhost"}:${e.PG_PORT || 5432}/${enc(e.PG_DATABASE)}`;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: databaseUrl() },
});
