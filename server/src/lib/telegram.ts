import crypto from "node:crypto";
import { prisma } from "./prisma.js";
import { markPaymentPaid } from "./payments.js";
import { currentWindow, resetCode, verificationCodeHash } from "./codes.js";
import { normalizePhone } from "./phone.js";

// Telegram bot for the Meatigo admin:
// - sends a message when a customer says "I have paid"
// - the message has Confirm / Reject buttons that update the payment
// Needs TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID in server/.env (skipped if missing).

const apiBase = () => process.env.TELEGRAM_API_BASE ?? "https://api.telegram.org";
const token = () => process.env.TELEGRAM_BOT_TOKEN;
const adminChat = () => process.env.TELEGRAM_ADMIN_CHAT_ID;

async function call(method: string, body: Record<string, unknown>) {
  const res = await fetch(`${apiBase()}/bot${token()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { ok: boolean; result?: any; description?: string };
  if (!json.ok) throw new Error(json.description ?? "Telegram error");
  return json.result;
}

let botUsername: string | null = null;
export const getBotUsername = () => botUsername ?? process.env.TELEGRAM_BOT_USERNAME ?? null;
// chat id -> what the person came for (set by /start reset or /start register)
const purposes = new Map<string, "reset" | "register">();

// Sends a message to one chat. Returns true when Telegram accepted it.
export async function sendTelegram(chatId: string, text: string): Promise<boolean> {
  if (!token()) return false;
  try {
    await call("sendMessage", { chat_id: chatId, text });
    return true;
  } catch (error) {
    console.error("Telegram send failed:", error instanceof Error ? error.message : error);
    return false;
  }
}

const askForPhone = {
  keyboard: [[{ text: "📱 Share my phone number", request_contact: true }]],
  resize_keyboard: true,
  one_time_keyboard: true,
};

async function handleContact(message: any) {
  const chatId = message.chat.id;
  const reply = (text: string) => call("sendMessage", { chat_id: chatId, text, reply_markup: { remove_keyboard: true } });
  // Telegram only marks a contact as the sender's own when user_id matches.
  if (!message.contact?.user_id || message.contact.user_id !== message.from?.id) {
    await reply("Please use the button to share your OWN phone number.");
    return;
  }
  const phone = normalizePhone(String(message.contact.phone_number ?? ""));
  if (!phone) {
    await reply("Sorry, that is not a Cambodian phone number. Meatigo accounts use Cambodian numbers.");
    return;
  }
  const purpose = purposes.get(String(chatId)) ?? "reset";
  const user = await prisma.user.findUnique({ where: { phone } });
  if (purpose === "register") {
    if (user) {
      await reply("This phone number already has a Meatigo account. Go to the website and log in, or use Forgot Password.");
      return;
    }
    const cooldownSince = new Date(Date.now() - 60_000);
    const recentCode = await prisma.phoneVerification.findFirst({
      where: { phone, createdAt: { gte: cooldownSince }, usedAt: null },
      select: { id: true },
    });
    if (recentCode) {
      await reply("A code was sent recently. Please wait 60 seconds before requesting another one.");
      return;
    }

    await prisma.phoneVerification.updateMany({
      where: { phone, usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = String(crypto.randomInt(100000, 1_000_000));
    await prisma.phoneVerification.create({
      data: {
        phone,
        telegramChatId: String(chatId),
        codeHash: verificationCodeHash(phone, code),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });

    await reply(
      `Your Meatigo sign-up code is:\n\n${code}\n\nIt expires in 15 minutes and can only be used once. Do not share it with anyone.`,
    );
    return;
  }
  if (!user || !user.isActive) {
    await reply("No Meatigo account uses this phone number yet. Please sign up on the website first.");
    return;
  }
  // Remember this chat so future codes arrive here automatically.
  let linked = false;
  try {
    await prisma.user.update({ where: { id: user.id }, data: { telegramChatId: String(chatId) } });
    linked = true;
  } catch (error) {
    console.error("Could not link Telegram chat (run prisma db push?):", error instanceof Error ? error.message : error);
  }
  if (linked) await call("sendMessage", { chat_id: chatId, text: "✅ Telegram is linked to your Meatigo account. From now on, your codes arrive here automatically." });
  await reply(
    `Your Meatigo password reset code is:\n\n${resetCode(user, currentWindow())}\n\nOn the website, choose Forgot Password, type your phone number, this code and a new password. It works for 15 minutes. If you did not ask for this, ignore it.`,
  );
}

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

// Called when the customer presses "I have paid"
export async function notifyPaymentClaimed(paymentId: string) {
  try {
    if (!token() || !adminChat()) return;
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: { order: { include: { items: true } } },
    });
    if (!payment) return;
    const user = await prisma.user.findUnique({
      where: { id: payment.order.userId },
      select: { name: true, email: true },
    });
    const items = payment.order.items
      .map((i) => `• ${i.nameSnapshot} x${i.qty}`)
      .join("\n");
    const text =
      `💰 Payment to check\n\n` +
      `Order: ${payment.order.orderNo}\n` +
      `Customer: ${user?.name ?? "?"} (${user?.email ?? "?"})\n` +
      `Amount: ${money(payment.amountCents)} via ${payment.method}\n\n` +
      `${items}\n\n` +
      `Check your ABA app, then press a button.`;
    await call("sendMessage", {
      chat_id: adminChat(),
      text,
      reply_markup: {
        inline_keyboard: [
          [
            { text: "✅ Confirm", callback_data: `ok:${paymentId}` },
            { text: "❌ Reject", callback_data: `no:${paymentId}` },
          ],
        ],
      },
    });
  } catch (error) {
    console.error("Telegram notify failed:", error instanceof Error ? error.message : error);
  }
}

async function rejectPayment(paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new Error("Payment not found");
  if (payment.status === "PAID") throw new Error("Already confirmed");
  await prisma.$transaction([
    prisma.payment.update({
      where: { id: paymentId },
      data: { status: "FAILED", note: "Rejected via Telegram" },
    }),
    prisma.orderStatusHistory.create({
      data: {
        orderId: payment.orderId,
        status: "PENDING_PAYMENT",
        note: "Payment rejected, customer can try again",
      },
    }),
  ]);
}

async function handleUpdate(update: any) {
  const message = update.message;
  if (message?.contact) {
    await handleContact(message);
    return;
  }
  const startMatch = typeof message?.text === "string" ? message.text.match(/^\/start\s+(reset|register)\b/) : null;
  if (startMatch) {
    purposes.set(String(message.chat.id), startMatch[1] as "reset" | "register");
    await call("sendMessage", {
      chat_id: message.chat.id,
      text:
        startMatch[1] === "register"
          ? "Welcome to Meatigo! Tap the button below to share your phone number and I will send your sign-up code."
          : "Meatigo password help. Tap the button below to share your phone number and I will send your reset code.",
      reply_markup: askForPhone,
    });
    return;
  }
  if (message?.text && /^\/(start|id)/.test(message.text)) {
    const chatId = String(message.chat.id);
    const isAdmin = chatId === adminChat();
    await call("sendMessage", {
      chat_id: message.chat.id,
      text: isAdmin
        ? "✅ You are the Meatigo admin. New payments to check will appear here."
        : `Your chat ID is: ${chatId}\n\nPut it in server/.env as TELEGRAM_ADMIN_CHAT_ID, then restart the API.`,
    });
    return;
  }

  const query = update.callback_query;
  if (!query?.data) return;
  if (String(query.message?.chat?.id) !== adminChat()) {
    await call("answerCallbackQuery", { callback_query_id: query.id, text: "Not allowed." });
    return;
  }
  const [action, paymentId] = String(query.data).split(":");
  try {
    if (action === "ok") await markPaymentPaid(paymentId, null, "Confirmed via Telegram");
    else if (action === "no") await rejectPayment(paymentId);
    else return;
    await call("answerCallbackQuery", {
      callback_query_id: query.id,
      text: action === "ok" ? "Payment confirmed" : "Payment rejected",
    });
    await call("editMessageText", {
      chat_id: query.message.chat.id,
      message_id: query.message.message_id,
      text: `${query.message.text}\n\n${action === "ok" ? "✅ CONFIRMED" : "❌ REJECTED"}`,
    });
  } catch (error) {
    await call("answerCallbackQuery", {
      callback_query_id: query.id,
      text: error instanceof Error ? error.message : "Something went wrong",
      show_alert: true,
    });
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Listens for button presses and /start. Uses long polling, so no public URL is needed.
export async function startTelegramBot() {
  if (!token()) {
    console.log("Telegram bot is off (no TELEGRAM_BOT_TOKEN)");
    return;
  }
  try {
    await call("deleteWebhook", {});
  } catch (error) {
    console.error("Telegram setup failed:", error instanceof Error ? error.message : error);
    return;
  }
  try {
    botUsername = (await call("getMe", {})).username ?? null;
  } catch {
    /* username can also be set with TELEGRAM_BOT_USERNAME */
  }
  console.log("Telegram bot is on");
  let offset = 0;
  for (;;) {
    try {
      const updates = await call("getUpdates", {
        offset,
        timeout: 25,
        allowed_updates: ["message", "callback_query"],
      });
      for (const update of updates) {
        offset = update.update_id + 1;
        await handleUpdate(update).catch((e) => console.error("Telegram handler:", e.message));
      }
    } catch (error) {
      console.error("Telegram polling:", error instanceof Error ? error.message : error);
      await sleep(5000);
    }
  }
}
