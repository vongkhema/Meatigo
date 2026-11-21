import { Router } from "express";
import { prisma } from "../lib/prisma.js";

const router = Router();

const include = { category: true, farm: true } as const;

function toApi(p: any) {
  return {
    id: p.id,
    name: p.name,
    category: p.category.name,
    group: p.category.group,
    price: p.priceCents / 100,
    oldPrice: p.oldPriceCents ? p.oldPriceCents / 100 : undefined,
    size: p.sizeLabel,
    stock: p.stockQty > 0,
    image: p.imageUrl,
    description: p.description,
    tags: p.tags,
    farm: p.farm.name,
    location: p.farm.location,
    province: p.farm.province,
    sellerType: p.farm.sellerType,
    organic: p.organic,
    batch: p.batch,
  };
}

router.get("/", async (req, res) => {
  const category = req.query.category ? String(req.query.category) : undefined;
  const q = req.query.q ? String(req.query.q) : undefined;
  const inStock = req.query.inStock === "true";
  const sort = String(req.query.sort ?? "");
  const limit = Math.min(Number(req.query.limit) || 100, 200);

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(category && { category: { name: category } }),
      ...(q && { name: { contains: q, mode: "insensitive" as const } }),
      ...(inStock && { stockQty: { gt: 0 } }),
    },
    include,
    orderBy:
      sort === "price_asc"
        ? { priceCents: "asc" }
        : sort === "price_desc"
          ? { priceCents: "desc" }
          : { id: "asc" },
    take: limit,
  });

  res.json({ success: true, data: products.map(toApi), meta: { count: products.length } });
});

router.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const product = Number.isInteger(id)
    ? await prisma.product.findFirst({ where: { id, isActive: true }, include })
    : null;
  if (!product) {
    return res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Product not found" },
    });
  }
  res.json({ success: true, data: toApi(product) });
});

export default router;
