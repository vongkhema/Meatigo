import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "../db/schema/schema.prisma",
  migrations: {
    path: "../db/migrations",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
