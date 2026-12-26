import sellerRouter from "./routes/seller.js";
import adminDashboardRouter from "./routes/admin-dashboard.js";
import membershipRouter from "./routes/membership.js";
import "dotenv/config";
import util from "node:util";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { prisma } from "./lib/prisma.js";
import authRouter from "./routes/auth.js";
import productsRouter from "./routes/products.js";
import ordersRouter from "./routes/orders.js";
import paymentsRouter from "./routes/payments.js";
import adminRouter from "./routes/admin.js";
import { startTelegramBot } from "./lib/telegram.js";

if (!process.env.JWT_ACCESS_SECRET || process.env.JWT_ACCESS_SECRET.length < 32) {
  console.warn("WARNING: JWT_ACCESS_SECRET is missing or shorter than 32 characters. Use a long random secret.");
}

const app = express();
app.set("trust proxy", 1);

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: "2mb" }));

const tooMany = {
  success: false,
  error: { code: "TOO_MANY_REQUESTS", message: "Too many attempts. Please try again later." },
};
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: tooMany,
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: tooMany,
});
const forgotLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: tooMany,
});
const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: tooMany,
});
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: tooMany,
});
app.use("/api/v1/auth/login", loginLimiter);
app.use("/api/v1/auth/register", registerLimiter);
app.use("/api/v1/auth/forgot", forgotLimiter);
app.use("/api/v1/auth/reset", resetLimiter);
app.use("/api/v1", apiLimiter);

app.get("/", (_req, res) => {
  res.json({
    success: true,
    data: { service: "Meatigo API", status: "ok", health: "/api/v1/health" },
  });
});

app.get("/api/v1/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ success: true, data: { status: "ok", database: "connected" } });
  } catch (err) {
    // Log everything useful about the failure, with any connection URL hidden.
    const e = err as { name?: string; code?: string; message?: string; cause?: unknown };
    const detail = util
      .inspect({ name: e?.name, code: e?.code, message: e?.message, cause: e?.cause }, { depth: 4, breakLength: 200 })
      .replace(/postgres(ql)?:\/\/[^\s'"]+/gi, "[url hidden]")
      .slice(0, 1500);
    console.error("Health check: database error:", detail);
    res.status(500).json({
      success: false,
      error: { code: "DB_ERROR", message: "Database not reachable" },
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

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));

void startTelegramBot();
