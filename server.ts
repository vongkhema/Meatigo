import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import util from "node:util";

import { isMockPrisma, prisma } from "./backend/src/lib/prisma.js";
import authRouter from "./backend/src/routes/auth.js";
import productsRouter from "./backend/src/routes/products.js";
import ordersRouter from "./backend/src/routes/orders.js";
import paymentsRouter from "./backend/src/routes/payments.js";
import adminRouter from "./backend/src/routes/admin.js";
import membershipRouter from "./backend/src/routes/membership.js";
import sellerRouter from "./backend/src/routes/seller.js";
import adminDashboardRouter from "./backend/src/routes/admin-dashboard.js";
import { startTelegramBot } from "./backend/src/lib/telegram.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set("trust proxy", 1);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: true }));
app.use(express.json({ limit: "2mb" }));

const tooMany = {
  success: false,
  error: { code: "TOO_MANY_REQUESTS", message: "Too many attempts. Please try again later." },
};

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 500,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: tooMany,
});

app.use("/api/v1", apiLimiter);

app.get("/api/v1/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      success: true,
      data: {
        status: isMockPrisma && process.env.DATABASE_URL ? "degraded" : "ok",
        database: isMockPrisma ? "offline-mock" : "connected",
      },
    });
  } catch (err) {
    const e = err as { name?: string; code?: string; message?: string; cause?: unknown };
    const detail = util
      .inspect({ name: e?.name, code: e?.code, message: e?.message, cause: e?.cause }, { depth: 4, breakLength: 200 })
      .replace(/postgres(ql)?:\/\/[^\s'"]+/gi, "[url hidden]")
      .slice(0, 1500);
    console.error("Health check: database error:", detail);
    res.json({
      success: true,
      data: { status: "degraded", database: "offline-mock" },
    });
  }
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/products", productsRouter);
app.use("/api/v1/orders", ordersRouter);
app.use("/api/v1/payments", paymentsRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/membership", membershipRouter);
app.use("/api/v1/seller", sellerRouter);
app.use("/api/v1/admin", adminDashboardRouter);

app.use("/api/v1", (_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: "API route not found" },
  });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[Meatigo] Server error:", err?.message || err);
  if (res.headersSent) return;
  res.status(500).json({
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Internal server error" },
  });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const port =
    envPort && envPort !== nginxPort
      ? envPort
      : Number(process.env.DEFAULT_APP_PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      root: path.resolve(__dirname, "frontend"),
      configFile: path.resolve(__dirname, "frontend/vite.config.ts"),
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "frontend/dist");
    const indexHtml = path.join(distDir, "index.html");
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(indexHtml);
      });
    } else {
      app.get("/", (_req, res) => {
        res.json({
          success: true,
          data: { service: "Meatigo API", status: "ok", health: "/api/v1/health" },
        });
      });
    }
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });

  if (process.env.TELEGRAM_PAYMENT_BOT_TOKEN || process.env.TELEGRAM_VERIFICATION_BOT_TOKEN) {
    try {
      void startTelegramBot();
    } catch {}
  }
}

startServer().catch((err) => {
  console.error("[Meatigo] Failed to start server:", err);
  process.exit(1);
});
