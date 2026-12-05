import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(authenticate, requireRole("ADMIN", "STAFF"));

const PAID_STATES = ["PAID", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"] as const;
const OPEN_STATES = ["PAID", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] as const;
const shop = { deliveryArea: { not: "membership" } };
const plans = { deliveryArea: "membership" };

router.get("/stats", async (_req, res) => {
  const [customers, orders, products, members, sales, memberSales, paymentsToCheck, openOrders] =
    await Promise.all([
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.order.count({ where: shop }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.membership.count({ where: { expiresAt: { gt: new Date() } } }),
      prisma.order.aggregate({ _sum: { totalCents: true }, where: { ...shop, status: { in: [...PAID_STATES] } } }),
      prisma.order.aggregate({ _sum: { totalCents: true }, where: { ...plans, status: { in: [...PAID_STATES] } } }),
      prisma.payment.count({ where: { status: "AWAITING_VERIFICATION" } }),
      prisma.order.count({ where: { ...shop, status: { in: [...OPEN_STATES] } } }),
    ]);
  res.json({
    success: true,
    data: {
      customers,
      orders,
      products,
      members,
      salesRevenue: (sales._sum.totalCents ?? 0) / 100,
      membershipRevenue: (memberSales._sum.totalCents ?? 0) / 100,
      paymentsToCheck,
      openOrders,
    },
  });
});

const listStatus = z.enum([
  "PENDING_PAYMENT", "PAID", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED",
]);

router.get("/orders", async (req, res) => {
  const status = listStatus.safeParse(req.query.status);
  const orders = await prisma.order.findMany({
    where: { ...shop, ...(status.success ? { status: status.data } : {}) },
    include: { user: { select: { name: true, email: true } }, items: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json({
    success: true,
    data: orders.map((o) => ({
      orderNo: o.orderNo,
      status: o.status,
      customerName: o.user.name,
      customerEmail: o.user.email,
      area: o.deliveryArea,
      total: o.totalCents / 100,
      discount: o.discountCents / 100,
      items: o.items.reduce((n, i) => n + i.qty, 0),
      createdAt: o.createdAt,
    })),
  });
});

const updateSchema = z.object({
  status: z.enum(["CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]),
});

router.post("/orders/:orderNo/status", async (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json({ success: false, error: { code: "VALIDATION_ERROR", message: "Choose a valid status" } });
  }
  const order = await prisma.order.findUnique({
    where: { orderNo: String(req.params.orderNo) },
    include: { items: true },
  });
  if (!order || order.deliveryArea === "membership") {
    return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Order not found" } });
  }
  if (order.status === "CANCELLED" || order.status === "DELIVERED") {
    return res.status(409).json({ success: false, error: { code: "ORDER_CLOSED", message: "This order is already closed" } });
  }
  if (order.status === "PENDING_PAYMENT" && parsed.data.status !== "CANCELLED") {
    return res.status(409).json({ success: false, error: { code: "NOT_PAID", message: "Confirm the payment first" } });
  }
  const next = parsed.data.status;
  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status: next } });
    await tx.orderStatusHistory.create({
      data: { orderId: order.id, status: next, note: "Updated by admin", changedById: req.user!.id },
    });
    if (next === "CANCELLED") {
      for (const i of order.items) {
        await tx.product.update({ where: { id: i.productId }, data: { stockQty: { increment: i.qty } } });
      }
    }
  });
  res.json({ success: true, data: { orderNo: order.orderNo, status: next } });
});

router.get("/sellers", async (_req, res) => {
  const farms = await prisma.farm.findMany({
    where: { ownerId: { not: null } },
    include: { owner: { select: { name: true, email: true } }, _count: { select: { products: true } } },
    orderBy: { name: "asc" },
  });
  res.json({
    success: true,
    data: farms.map((f) => ({
      id: f.id,
      name: f.name,
      status: f.status,
      ownerName: f.owner?.name ?? "",
      ownerEmail: f.owner?.email ?? "",
      products: f._count.products,
    })),
  });
});

router.post("/sellers/:id/status", async (req, res) => {
  const parsed = z.object({ status: z.enum(["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]) }).safeParse(req.body);
  if (!parsed.success) return res.status(422).json({ success: false, error: { code: "VALIDATION_ERROR", message: "Choose a valid status" } });
  const done = await prisma.farm.updateMany({ where: { id: String(req.params.id) }, data: { status: parsed.data.status } });
  if (!done.count) return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Farm not found" } });
  res.json({ success: true, data: { status: parsed.data.status } });
});

router.get("/pending-products", async (_req, res) => {
  const items = await prisma.product.findMany({
    where: { isActive: false },
    include: { farm: true, category: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json({
    success: true,
    data: items.map((p) => ({ id: p.id, name: p.name, price: p.priceCents / 100, stock: p.stockQty, farm: p.farm.name, category: p.category.name })),
  });
});

router.post("/products/:id/approve", async (req, res) => {
  const done = await prisma.product.updateMany({ where: { id: Number(req.params.id) }, data: { isActive: true } });
  if (!done.count) return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Product not found" } });
  res.json({ success: true, data: { id: Number(req.params.id) } });
});

router.post("/products/:id/reject", async (req, res) => {
  await prisma.product.deleteMany({ where: { id: Number(req.params.id), isActive: false } });
  res.json({ success: true, data: { id: Number(req.params.id) } });
});

router.get("/memberships", async (_req, res) => {
  const rows = await prisma.membership.findMany({ include: { user: true }, orderBy: { createdAt: "desc" } });
  const now = new Date();
  res.json({
    success: true,
    data: rows.map((m) => ({
      id: m.id,
      name: m.user.name,
      email: m.user.email,
      phone: m.user.phone,
      tier: m.tier,
      startsAt: m.startsAt,
      expiresAt: m.expiresAt,
      active: m.expiresAt > now,
      freeDeliveriesUsed: m.freeDeliveriesUsed,
    })),
  });
});

export default router;
