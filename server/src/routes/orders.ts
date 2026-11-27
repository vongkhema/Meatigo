import { Router } from "express";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authenticate } from "../middleware/auth.js";
import { PLANS, getActiveMembership, type Tier } from "../lib/membership.js";

const router = Router();
router.use(authenticate);

// Placeholder delivery fees in cents. We will match these to your design later.
const DELIVERY_FEE_CENTS: Record<string, number> = { central: 300, outer: 600 };
const DEFAULT_DELIVERY_FEE_CENTS = 600;
const FREE_CENTRAL_OVER_CENTS = 7500; // central delivery is free over $75

class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const placeSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1)
    .max(50),
  deliveryArea: z.string().min(1),
  address: z.string().trim().min(5),
  deliverySlot: z.string().min(1),
  paymentMethod: z.enum(["KHQR", "ABA", "WING", "CARD", "COD"]),
});

const orderInclude = {
  items: true,
  history: { orderBy: { createdAt: "asc" } },
  payments: true,
} as const;

function makeOrderNo() {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `MG-${day}-${randomInt(1000, 10000)}`;
}

function toApi(o: any) {
  const payment = o.payments?.[0];
  return {
    id: o.id,
    orderNo: o.orderNo,
    status: o.status,
    deliveryArea: o.deliveryArea,
    address: o.deliveryAddress,
    deliverySlot: o.deliverySlot,
    paymentMethod: o.paymentMethod,
    subtotal: o.subtotalCents / 100,
    deliveryFee: o.deliveryFeeCents / 100,
    discount: (o.discountCents ?? 0) / 100,
    total: o.totalCents / 100,
    createdAt: o.createdAt,
    items: o.items.map((i: any) => ({
      productId: i.productId,
      name: i.nameSnapshot,
      qty: i.qty,
      unitPrice: i.unitPriceCents / 100,
      lineTotal: (i.unitPriceCents * i.qty) / 100,
    })),
    history: o.history.map((h: any) => ({
      status: h.status,
      note: h.note,
      createdAt: h.createdAt,
    })),
    payment: payment
      ? {
          id: payment.id,
          method: payment.method,
          status: payment.status,
          expiresAt: payment.expiresAt,
        }
      : null,
  };
}

router.post("/", async (req, res) => {
  const parsed = placeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Please check your order details",
        details: parsed.error.flatten().fieldErrors,
      },
    });
  }
  const input = parsed.data;

  // Merge duplicate products into one line
  const qtyById = new Map<number, number>();
  for (const item of input.items) {
    qtyById.set(item.productId, (qtyById.get(item.productId) ?? 0) + item.quantity);
  }

  try {
    const order = await prisma.$transaction(async (tx) => {
      const ids = [...qtyById.keys()];
      const products = await tx.product.findMany({
        where: { id: { in: ids }, isActive: true },
      });
      if (products.length !== ids.length) {
        throw new HttpError(404, "PRODUCT_NOT_FOUND", "A product is no longer available");
      }

      let subtotalCents = 0;
      const lines: {
        productId: number;
        nameSnapshot: string;
        unitPriceCents: number;
        qty: number;
      }[] = [];

      for (const p of products) {
        const qty = qtyById.get(p.id)!;
        // Atomic stock check and deduction: fails if not enough stock
        const updated = await tx.product.updateMany({
          where: { id: p.id, stockQty: { gte: qty } },
          data: { stockQty: { decrement: qty } },
        });
        if (updated.count === 0) {
          throw new HttpError(409, "OUT_OF_STOCK", `${p.name} is out of stock`);
        }
        subtotalCents += p.priceCents * qty;
        lines.push({
          productId: p.id,
          nameSnapshot: p.name,
          unitPriceCents: p.priceCents,
          qty,
        });
      }

      let deliveryFeeCents =
        input.deliveryArea === "central" && subtotalCents > FREE_CENTRAL_OVER_CENTS
          ? 0
          : (DELIVERY_FEE_CENTS[input.deliveryArea] ?? DEFAULT_DELIVERY_FEE_CENTS);
      const member = await getActiveMembership(tx, req.user!.id);
      let discountCents = 0;
      if (member) {
        const plan = PLANS[member.tier as Tier];
        discountCents = Math.round(subtotalCents * plan.discount);
        if (deliveryFeeCents > 0) {
          if (plan.freeDeliveries === Infinity) {
            deliveryFeeCents = 0;
          } else if (member.freeDeliveriesUsed < plan.freeDeliveries) {
            deliveryFeeCents = 0;
            await tx.membership.update({
              where: { userId: member.userId },
              data: { freeDeliveriesUsed: { increment: 1 } },
            });
          }
        }
      }
      const totalCents = subtotalCents - discountCents + deliveryFeeCents;
      const isCod = input.paymentMethod === "COD";
      const status = isCod ? "CONFIRMED" : "PENDING_PAYMENT";

      return tx.order.create({
        data: {
          orderNo: makeOrderNo(),
          userId: req.user!.id,
          status,
          deliveryArea: input.deliveryArea,
          deliveryAddress: input.address,
          deliverySlot: input.deliverySlot,
          paymentMethod: input.paymentMethod,
          subtotalCents,
          deliveryFeeCents,
          discountCents,
          totalCents,
          items: { create: lines },
          history: {
            create: { status, note: "Order placed", changedById: req.user!.id },
          },
          payments: {
            create: {
              method: input.paymentMethod,
              amountCents: totalCents,
              status: "PENDING",
            },
          },
        },
        include: orderInclude,
      });
    });

    res.status(201).json({ success: true, data: toApi(order) });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({
        success: false,
        error: { code: error.code, message: error.message },
      });
    }
    throw error;
  }
});

router.get("/", async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { userId: req.user!.id },
    include: orderInclude,
    orderBy: { createdAt: "desc" },
  });
  res.json({ success: true, data: orders.map(toApi) });
});

router.get("/:orderNo", async (req, res) => {
  const order = await prisma.order.findFirst({
    where: { orderNo: req.params.orderNo, userId: req.user!.id },
    include: orderInclude,
  });
  if (!order) {
    return res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Order not found" },
    });
  }
  res.json({ success: true, data: toApi(order) });
});

export default router;
