import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError, route } from "../lib/http-error.js";
import { markPaymentPaid } from "../lib/payments.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(authenticate, requireRole("ADMIN", "STAFF"));

const statusSchema = z.enum([
  "PENDING",
  "AWAITING_VERIFICATION",
  "PAID",
  "FAILED",
  "EXPIRED",
  "REFUNDED",
]);

// List payments. Use ?status=AWAITING_VERIFICATION to see the ones that need checking.
router.get(
  "/payments",
  route(async (req, res) => {
    const status = statusSchema.safeParse(req.query.status);
    const payments = await prisma.payment.findMany({
      where: status.success ? { status: status.data } : {},
      include: { order: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const userIds = [...new Set(payments.map((p) => p.order.userId))];
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));

    res.json({
      success: true,
      data: payments.map((p) => ({
        id: p.id,
        orderNo: p.order.orderNo,
        orderStatus: p.order.status,
        method: p.method,
        status: p.status,
        amount: p.amountCents / 100,
        note: p.note,
        customerName: byId.get(p.order.userId)?.name ?? "",
        customerEmail: byId.get(p.order.userId)?.email ?? "",
        createdAt: p.createdAt,
        paidAt: p.paidAt,
      })),
    });
  }),
);

// Admin saw the money arrive: mark the payment paid and the order PAID
router.post(
  "/payments/:id/confirm",
  route(async (req, res) => {
    await markPaymentPaid(String(req.params.id), req.user!.id, "Confirmed by admin");
    res.json({ success: true, data: { paymentStatus: "PAID" } });
  }),
);

// Admin did not receive the money: reject, the customer can try again
router.post(
  "/payments/:id/reject",
  route(async (req, res) => {
    const body = z
      .object({ reason: z.string().trim().max(200).optional() })
      .safeParse(req.body ?? {});
    const id = String(req.params.id);
    const payment = await prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new HttpError(404, "NOT_FOUND", "Payment not found");
    if (payment.status === "PAID") {
      throw new HttpError(409, "ALREADY_PAID", "This payment is already confirmed");
    }
    const reason = body.success ? body.data.reason : undefined;
    await prisma.$transaction([
      prisma.payment.update({
        where: { id },
        data: {
          status: "FAILED",
          verifiedById: req.user!.id,
          verifiedAt: new Date(),
          note: reason ? `Rejected: ${reason}` : "Rejected by admin",
        },
      }),
      prisma.orderStatusHistory.create({
        data: {
          orderId: payment.orderId,
          status: "PENDING_PAYMENT",
          note: "Payment rejected, customer can try again",
          changedById: req.user!.id,
        },
      }),
    ]);
    res.json({ success: true, data: { paymentStatus: "FAILED" } });
  }),
);

export default router;
