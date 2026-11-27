import { prisma } from "./prisma.js";
import { HttpError } from "./http-error.js";
import { PLANS, activateMembership, type Tier } from "./membership.js";

// Marks a payment as paid and moves its order from PENDING_PAYMENT to PAID.
// Safe to call twice: an already-paid payment is returned unchanged.
export async function markPaymentPaid(
  paymentId: string,
  actorId: string | null,
  note: string,
) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: { order: true },
    });
    if (!payment) throw new HttpError(404, "NOT_FOUND", "Payment not found");
    if (payment.status === "PAID") return payment;
    if (payment.status === "REFUNDED" || payment.status === "FAILED") {
      throw new HttpError(409, "PAYMENT_CLOSED", "This payment can no longer be marked as paid");
    }

    const updated = await tx.payment.update({
      where: { id: paymentId },
      data: {
        status: "PAID",
        paidAt: new Date(),
        verifiedById: actorId,
        verifiedAt: actorId ? new Date() : null,
        note,
      },
    });

    if (payment.order.status === "PENDING_PAYMENT") {
      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: "PAID" },
      });
      await tx.orderStatusHistory.create({
        data: { orderId: payment.orderId, status: "PAID", note, changedById: actorId },
      });
    }
    if (payment.order.deliveryArea === "membership") {
      const [tier, period] = payment.order.deliverySlot.split(":");
      if (tier in PLANS) {
        await activateMembership(tx, payment.order.userId, tier as Tier, period === "year" ? "year" : "month");
      }
    }
    return updated;
  });
}
