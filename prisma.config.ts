import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Migrations use the direct (unpooled) connection; the app uses DATABASE_URL.
  // Read with process.env (not env()) so `prisma generate` works without a .env,
  // e.g. on a fresh clone or during `npm install`.
  datasource: {
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
});
