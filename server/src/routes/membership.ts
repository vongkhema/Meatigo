import { Router } from "express";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authenticate } from "../middleware/auth.js";
import { PLANS, getActiveMembership, type Tier } from "../lib/membership.js";

const router = Router();
router.use(authenticate);

router.get("/me", async (req, res) => {
  const m = await getActiveMembership(prisma, req.user!.id);
  if (!m) return res.json({ success: true, data: { tier: null } });
  const plan = PLANS[m.tier as Tier];
  res.json({
    success: true,
    data: {
      tier: plan.label,
      expiresAt: m.expiresAt,
      freeDeliveriesLeft:
        plan.freeDeliveries === Infinity ? null : Math.max(0, plan.freeDeliveries - m.freeDeliveriesUsed),
    },
  });
});

const subscribeSchema = z.object({
  tier: z.enum(["Bronze", "Silver", "Gold"]),
  period: z.enum(["month", "year"]),
});

router.post("/subscribe", async (req, res) => {
  // Admin and staff accounts run the shop; they cannot buy or join memberships.
  if (req.user!.role === "ADMIN" || req.user!.role === "STAFF") {
    return res.status(403).json({
      success: false,
      error: { code: "FORBIDDEN", message: "Admin and staff accounts cannot join a membership." },
    });
  }
  const parsed = subscribeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Please choose a plan" },
    });
  }
  const { tier, period } = parsed.data;
  const key = tier.toUpperCase() as Tier;
  const plan = PLANS[key];
  const cents = period === "year" ? plan.yearlyCents : plan.monthlyCents;
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const userId = req.user!.id;

  const order = await prisma.order.create({
    data: {
      orderNo: `MB-${day}-${randomInt(1000, 10000)}`,
      userId,
      status: "PENDING_PAYMENT",
      deliveryArea: "membership",
      deliveryAddress: `${plan.label} membership (${period})`,
      deliverySlot: `${key}:${period}`,
      paymentMethod: "KHQR",
      subtotalCents: cents,
      deliveryFeeCents: 0,
      discountCents: 0,
      totalCents: cents,
      history: {
        create: { status: "PENDING_PAYMENT", note: "Membership requested", changedById: userId },
      },
      payments: { create: { method: "KHQR", amountCents: cents, status: "PENDING" } },
    },
  });
  res.status(201).json({ success: true, data: { orderNo: order.orderNo } });
});

// Ends the customer's own membership now. There is no automatic billing, so nothing else to stop.
router.post("/cancel", async (req, res) => {
  const m = await getActiveMembership(prisma, req.user!.id);
  if (!m) {
    return res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "You do not have an active membership." },
    });
  }
  await prisma.membership.update({ where: { userId: req.user!.id }, data: { expiresAt: new Date() } });
  res.json({ success: true, data: { tier: null } });
});

export default router;
