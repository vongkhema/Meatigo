import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

type Item = {
  id: number;
  name: string;
  category: string;
  group: string;
  price: number;
  oldPrice?: number;
  size?: string;
  stock?: boolean;
  image?: string;
  description?: string;
  tags?: string[];
  farm: string;
  location?: string;
  province?: string;
  sellerType?: string;
  organic?: boolean;
  batch?: string;
};

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

async function main() {
  const file = path.resolve(process.cwd(), "../src/app/(frontend)/products.json");
  const items: Item[] = JSON.parse(readFileSync(file, "utf8"));

  for (const p of items) {
    const category = await prisma.category.upsert({
      where: { slug: slug(p.category) },
      update: {},
      create: { name: p.category, group: p.group, slug: slug(p.category) },
    });
    const farm = await prisma.farm.upsert({
      where: { name: p.farm },
      update: {},
      create: {
        name: p.farm,
        location: p.location ?? "",
        province: p.province ?? "",
        sellerType: p.sellerType ?? "",
      },
    });
    const data = {
      name: p.name,
      priceCents: Math.round(p.price * 100),
      oldPriceCents: p.oldPrice ? Math.round(p.oldPrice * 100) : null,
      sizeLabel: p.size ?? "",
      stockQty: p.stock ? 100 : 0,
      imageUrl: p.image ?? null,
      description: p.description ?? null,
      tags: p.tags ?? [],
      organic: Boolean(p.organic),
      batch: p.batch ?? null,
      categoryId: category.id,
      farmId: farm.id,
    };
    await prisma.product.upsert({
      where: { id: p.id },
      update: data,
      create: { id: p.id, ...data },
    });
  }

  await prisma.$queryRawUnsafe(
    "SELECT setval(pg_get_serial_sequence('\"Product\"','id'), (SELECT MAX(id) FROM \"Product\"))",
  );
  console.log("Loaded " + items.length + " products");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
