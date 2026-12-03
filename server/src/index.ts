import sellerRouter from "./routes/seller.js";
import adminDashboardRouter from "./routes/admin-dashboard.js";
import membershipRouter from "./routes/membership.js";
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { prisma } from "./lib/prisma.js";
import authRouter from "./routes/auth.js";
import productsRouter from "./routes/products.js";
import ordersRouter from "./routes/orders.js";
import paymentsRouter from "./routes/payments.js";
import adminRouter from "./routes/admin.js";
import { startTelegramBot } from "./lib/telegram.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: "2mb" }));

app.get("/api/v1/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ success: true, data: { status: "ok", database: "connected" } });
  } catch {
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
