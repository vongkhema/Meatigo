import { Router } from "express";
import QRCode from "qrcode";
import { KHQR, CURRENCY, TAG } from "ts-khqr";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError, route } from "../lib/http-error.js";
import { markPaymentPaid } from "../lib/payments.js";
import { notifyPaymentClaimed } from "../lib/telegram.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();
router.use(authenticate);

// "devb" is the Bakong test bank code. Replace with your real Bakong account ID
// later by setting KHQR_ACCOUNT_ID in server/.env
const ACCOUNT_ID = process.env.KHQR_ACCOUNT_ID ?? "meatigo@devb";
const MERCHANT_NAME = process.env.KHQR_MERCHANT_NAME ?? "Meatigo";
const MERCHANT_CITY = process.env.KHQR_MERCHANT_CITY ?? "Phnom Penh";
// ABA business/personal QRs are "merchant" type: set these to use your real ABA account
const MERCHANT_ID = process.env.KHQR_MERCHANT_ID;
const ACQUIRING_BANK = process.env.KHQR_ACQUIRING_BANK ?? "ABA Bank";
const EXPIRE_MINUTES = Number(process.env.KHQR_EXPIRE_MINUTES) || 15;
const SIMULATION = (process.env.PAYMENT_MODE ?? "simulation") !== "live";

async function findOwnOrder(orderNo: string, userId: string) {
  const order = await prisma.order.findFirst({
    where: { orderNo, userId },
    include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!order) throw new HttpError(404, "NOT_FOUND", "Order not found");
  const payment = order.payments[0];
  if (!payment) throw new HttpError(404, "NOT_FOUND", "Payment not found");
  return { order, payment };
}

async function expireIfNeeded<T extends { id: string; status: string; expiresAt: Date | null }>(
  payment: T,
) {
  if (
    payment.status === "PENDING" &&
    payment.expiresAt &&
    payment.expiresAt.getTime() < Date.now()
  ) {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "EXPIRED" } });
    return { ...payment, status: "EXPIRED" };
  }
  return payment;
}

// Create (or re-use) the KHQR code for an order
router.post(
  "/:orderNo/khqr",
  route(async (req, res) => {
    const { order, payment } = await findOwnOrder(String(req.params.orderNo), req.user!.id);

    if (order.paymentMethod !== "KHQR") {
      throw new HttpError(400, "WRONG_METHOD", "This order was not placed with KHQR");
    }
    if (order.status !== "PENDING_PAYMENT" || payment.status === "PAID") {
      throw new HttpError(409, "ORDER_NOT_PAYABLE", "This order is not waiting for payment");
    }

    let qr = payment.khqrPayload;
    let md5 = payment.providerRef;
    let expiresAt = payment.expiresAt;
    const stillValid =
      qr &&
      expiresAt &&
      expiresAt.getTime() > Date.now() &&
      ["PENDING", "AWAITING_VERIFICATION"].includes(payment.status);

    if (!stillValid) {
      expiresAt = new Date(Date.now() + EXPIRE_MINUTES * 60 * 1000);
      const result = KHQR.generate({
        ...(MERCHANT_ID
          ? { tag: TAG.MERCHANT, merchantID: MERCHANT_ID, acquiringBank: ACQUIRING_BANK }
          : { tag: TAG.INDIVIDUAL }),
        accountID: ACCOUNT_ID,
        merchantName: MERCHANT_NAME,
        merchantCity: MERCHANT_CITY,
        currency: CURRENCY.USD,
        amount: payment.amountCents / 100,
        expirationTimestamp: expiresAt.getTime(),
        additionalData: { billNumber: order.orderNo },
      });
      if (result.status.code !== 0 || !result.data) {
        throw new HttpError(500, "KHQR_FAILED", result.status.message ?? "Could not create KHQR");
      }
      qr = result.data.qr;
      md5 = result.data.md5;
      await prisma.payment.update({
        where: { id: payment.id },
        data: { khqrPayload: qr, providerRef: md5, expiresAt, status: "PENDING" },
      });
    }

    const qrImage = await QRCode.toDataURL(qr!, { margin: 1, width: 320 });
    res.json({
      success: true,
      data: {
        paymentId: payment.id,
        orderNo: order.orderNo,
        status: stillValid ? payment.status : "PENDING",
        amount: payment.amountCents / 100,
        currency: "USD",
        merchantName: MERCHANT_NAME,
        qr,
        qrImage,
        md5,
        expiresAt,
        simulation: SIMULATION,
      },
    });
  }),
);

// Poll this to see if the order has been paid
router.get(
  "/:orderNo/status",
  route(async (req, res) => {
    const found = await findOwnOrder(String(req.params.orderNo), req.user!.id);
    const payment = await expireIfNeeded(found.payment);
    res.json({
      success: true,
      data: {
        orderNo: found.order.orderNo,
        orderStatus: found.order.status,
        paymentStatus: payment.status,
        expiresAt: payment.expiresAt,
        paidAt: payment.paidAt,
      },
    });
  }),
);

// Customer says "I have paid" (optional bank reference). An admin verifies later.
router.post(
  "/:orderNo/claim",
  route(async (req, res) => {
    const body = z
      .object({ reference: z.string().trim().max(100).optional() })
      .safeParse(req.body ?? {});
    if (!body.success) {
      throw new HttpError(422, "VALIDATION_ERROR", "Reference is too long");
    }
    const found = await findOwnOrder(String(req.params.orderNo), req.user!.id);
    const payment = await expireIfNeeded(found.payment);

    if (payment.status === "EXPIRED") {
      throw new HttpError(409, "EXPIRED", "This QR has expired. Please create a new one");
    }
    if (payment.status !== "PENDING") {
      throw new HttpError(409, "ORDER_NOT_PAYABLE", "This payment cannot be submitted again");
    }

    const note = body.data.reference
      ? `Customer says paid. Bank reference: ${body.data.reference}`
      : "Customer says paid";
    await prisma.$transaction([
      prisma.payment.update({
        where: { id: payment.id },
        data: { status: "AWAITING_VERIFICATION", note },
      }),
      prisma.orderStatusHistory.create({
        data: {
          orderId: found.order.id,
          status: found.order.status,
          note: "Payment submitted, waiting for verification",
          changedById: req.user!.id,
        },
      }),
    ]);
    void notifyPaymentClaimed(payment.id);
    res.json({ success: true, data: { paymentStatus: "AWAITING_VERIFICATION" } });
  }),
);

// Demo only: pretend the bank confirmed. Disabled when PAYMENT_MODE=live.
router.post(
  "/:orderNo/simulate-paid",
  route(async (req, res) => {
    if (!SIMULATION) {
      throw new HttpError(403, "NOT_AVAILABLE", "Simulated payments are turned off");
    }
    const { payment } = await findOwnOrder(String(req.params.orderNo), req.user!.id);
    await markPaymentPaid(payment.id, null, "Simulated payment");
    res.json({ success: true, data: { paymentStatus: "PAID" } });
  }),
);

export default router;
