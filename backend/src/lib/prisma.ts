import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createMockPrisma() {
  const model = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    create: async (args?: { data?: Record<string, unknown> }) => ({ id: "mock-id", ...(args?.data ?? {}) }),
    update: async (args?: { data?: Record<string, unknown> }) => ({ ...(args?.data ?? {}) }),
    updateMany: async () => ({ count: 0 }),
    upsert: async (args?: { create?: Record<string, unknown> }) => ({ id: "mock-id", ...(args?.create ?? {}) }),
    delete: async () => ({}),
    deleteMany: async () => ({ count: 0 }),
    count: async () => 0,
    aggregate: async () => ({ _sum: { totalCents: 0 } }),
  };

  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === "$queryRaw") return async () => [];
        if (prop === "$executeRaw") return async () => 0;
        if (prop === "$connect") return async () => {};
        if (prop === "$disconnect") return async () => {};
        if (prop === "$transaction") {
          return async (arg: unknown) => {
            if (typeof arg === "function") return (arg as (tx: unknown) => unknown)(prisma);
            if (Array.isArray(arg)) return Promise.all(arg);
            return null;
          };
        }
        return model;
      },
    },
  );
}

let prismaInstance: any;
export let isMockPrisma = false;

const generatedClientJs = path.resolve(__dirname, "../../generated/prisma/client.js");
const generatedClientTs = path.resolve(__dirname, "../../generated/prisma/client.ts");
const generatedClientPath = fs.existsSync(generatedClientJs)
  ? generatedClientJs
  : fs.existsSync(generatedClientTs)
    ? generatedClientTs
    : null;

if (process.env.DATABASE_URL && generatedClientPath) {
  try {
    const { PrismaPg } = await import("@prisma/adapter-pg");
    const { PrismaClient } = await import(pathToFileURL(generatedClientPath).href);
    const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
    prismaInstance = new PrismaClient({ adapter });
  } catch (err) {
    console.error("[Meatigo] Prisma initialization failed, falling back to offline mock:", err);
    prismaInstance = createMockPrisma();
    isMockPrisma = true;
  }
} else {
  if (!process.env.DATABASE_URL) {
    console.warn("[Meatigo] DATABASE_URL not set — running with offline mock database.");
  } else {
    console.error("[Meatigo] DATABASE_URL is set, but Prisma generated client was not found at backend/generated/prisma — run `prisma generate --schema db/schema/schema.prisma`.");
  }
  prismaInstance = createMockPrisma();
  isMockPrisma = true;
}

export const prisma = prismaInstance;