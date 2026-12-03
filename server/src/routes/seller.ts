import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(authenticate, requireRole("SELLER"));

const myFarm = (userId: string) => prisma.farm.findUnique({ where: { ownerId: userId } });

router.get("/categories", async (_req, res) => {
  const cats = await prisma.category.findMany({ orderBy: { name: "asc" } });
  res.json({ success: true, data: cats.map((c) => ({ id: c.id, name: c.name, group: c.group })) });
});

router.get("/products", async (req, res) => {
  const farm = await myFarm(req.user!.id);
  if (!farm) return res.json({ success: true, data: { farmStatus: null, products: [] } });
  const products = await prisma.product.findMany({
    where: { farmId: farm.id },
    include: { category: true },
    orderBy: { createdAt: "desc" },
  });
  res.json({
    success: true,
    data: {
      farmName: farm.name,
      farmStatus: farm.status,
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        price: p.priceCents / 100,
        stock: p.stockQty,
        sizeLabel: p.sizeLabel,
        category: p.category.name,
        live: p.isActive,
      })),
    },
  });
});

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
  price: z.number().positive().max(10000),
  stock: z.number().int().min(0).max(100000),
  sizeLabel: z.string().trim().max(80).optional(),
  categoryId: z.string().min(1),
  imageUrl: z
    .string()
    .max(400000)
    .refine((v) => v === "" || /^(https?:\/\/|data:image\/)/.test(v), "Bad image")
    .optional(),
  description: z.string().trim().max(500).optional(),
});

const err = (code: string, message: string) => ({ success: false, error: { code, message } });

router.post("/products", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(422).json(err("VALIDATION_ERROR", "Please check the product details"));
  const farm = await myFarm(req.user!.id);
  if (!farm || farm.status !== "APPROVED") {
    return res.status(403).json(err("FARM_NOT_APPROVED", "Your farm is waiting for admin approval"));
  }
  const d = parsed.data;
  const max = await prisma.product.aggregate({ _max: { id: true } });
  const product = await prisma.product.create({
    data: {
      id: (max._max.id ?? 0) + 1,
      name: d.name,
      priceCents: Math.round(d.price * 100),
      stockQty: d.stock,
      sizeLabel: d.sizeLabel ?? "",
      imageUrl: d.imageUrl || null,
      description: d.description || null,
      categoryId: d.categoryId,
      farmId: farm.id,
      isActive: true,
    },
  });
  res.status(201).json({ success: true, data: { id: product.id } });
});

router.post("/products/:id/stock", async (req, res) => {
  const stock = z.number().int().min(0).max(100000).safeParse(req.body?.stock);
  if (!stock.success) return res.status(422).json(err("VALIDATION_ERROR", "Enter a stock number"));
  const farm = await myFarm(req.user!.id);
  const id = Number(req.params.id);
  const done = farm
    ? await prisma.product.updateMany({ where: { id, farmId: farm.id }, data: { stockQty: stock.data } })
    : { count: 0 };
  if (!done.count) return res.status(404).json(err("NOT_FOUND", "Product not found"));
  res.json({ success: true, data: { id, stock: stock.data } });
});

const editSchema = z.object({
  price: z.number().positive().max(10000).optional(),
  description: z.string().trim().max(500).optional(),
  live: z.boolean().optional(),
});

router.post("/products/:id/edit", async (req, res) => {
  const parsed = editSchema.safeParse(req.body);
  if (!parsed.success) return res.status(422).json(err("VALIDATION_ERROR", "Please check the details"));
  const farm = await myFarm(req.user!.id);
  const id = Number(req.params.id);
  const d = parsed.data;
  const data: { priceCents?: number; description?: string | null; isActive?: boolean } = {};
  if (d.price !== undefined) data.priceCents = Math.round(d.price * 100);
  if (d.description !== undefined) data.description = d.description || null;
  if (d.live !== undefined) data.isActive = d.live;
  const done =
    farm && farm.status === "APPROVED"
      ? await prisma.product.updateMany({ where: { id, farmId: farm.id }, data })
      : { count: 0 };
  if (!done.count) return res.status(404).json(err("NOT_FOUND", "Product not found"));
  res.json({ success: true, data: { id } });
});

router.get("/orders", async (req, res) => {
  const farm = await myFarm(req.user!.id);
  if (!farm) return res.json({ success: true, data: { lines: [], sales: 0 } });
  const items = await prisma.orderItem.findMany({
    where: { product: { farmId: farm.id }, order: { status: { not: "PENDING_PAYMENT" } } },
    include: { order: true },
    orderBy: { order: { createdAt: "desc" } },
    take: 100,
  });
  const lines = items.map((i) => ({
    orderNo: i.order.orderNo,
    status: i.order.status,
    name: i.nameSnapshot,
    qty: i.qty,
    total: (i.unitPriceCents * i.qty) / 100,
    createdAt: i.order.createdAt,
  }));
  const sales =
    items.filter((i) => i.order.status !== "CANCELLED").reduce((n, i) => n + i.unitPriceCents * i.qty, 0) / 100;
  res.json({ success: true, data: { lines, sales } });
});

export default router;
