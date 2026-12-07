
import { prisma } from "./prisma.js";
import { markPaymentPaid } from "./payments.js";
import {
  currentWindow,
  resetCode,
  generateRegistrationCode,
  hashRegistrationCode,
} from "./codes.js";
import { normalizeIntlPhone } from "./phone.js";

const apiBase = () =>
  process.env.TELEGRAM_API_BASE ?? "https://api.telegram.org";

// Separate bot tokens
const paymentToken = () =>
  process.env.TELEGRAM_PAYMENT_BOT_TOKEN;

const verificationToken = () =>
  process.env.TELEGRAM_VERIFICATION_BOT_TOKEN;

const adminChat = () =>
  process.env.TELEGRAM_ADMIN_CHAT_ID;



// Call the Telegram API using the selected bot token.
async function call(
  botToken: string,
  method: string,
  body: Record<string, unknown>,
) {
  let res: Response;

  try {
    res = await fetch(
      `${apiBase()}/bot${botToken}/${method}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(35_000),
      },
    );
  } catch (error) {
    const detail =
      error instanceof Error
        ? `${error.name}: ${error.message}; cause: ${
            error.cause instanceof Error
              ? error.cause.message
              : String(error.cause ?? "unknown")
          }`
        : String(error);

    throw new Error(
      `Telegram ${method} network failure: ${detail}`,
    );
  }

  if (!res.ok) {
    throw new Error(
      `Telegram ${method} HTTP error: ${res.status} ${res.statusText}`,
    );
  }

  const json = (await res.json()) as {
    ok: boolean;
    result?: any;
    description?: string;
  };

  if (!json.ok) {
    throw new Error(
      `Telegram ${method} API error: ${json.description ?? "Unknown error"}`,
    );
  }

  return json.result;
}


let verificationBotUsername: string | null = null;

// Only report a username while the verification bot can really run (token set and
// different from the payment bot). Otherwise phone verification stays off, never half-on.
export const getBotUsername = () =>
  verificationToken() && verificationToken() !== paymentToken()
    ? (verificationBotUsername ?? process.env.TELEGRAM_VERIFICATION_BOT_USERNAME ?? null)
    : null;

// ============================================================
// VERIFICATION BOT
// Registration OTP and password reset
// ============================================================

// Chat ID -> what the customer came for.
const purposes = new Map<string, "reset" | "register">();

// Send messages through the VERIFICATION bot.
export async function sendTelegram(
  chatId: string,
  text: string,
): Promise<boolean> {
  const token = verificationToken();

  if (!token) return false;

  try {
    await call(token, "sendMessage", {
      chat_id: chatId,
      text,
    });

    return true;
  } catch (error) {
    console.error(
      "Verification bot send failed:",
      error instanceof Error ? error.message : error,
    );

    return false;
  }
}

const askForPhone = {
  keyboard: [
    [{ text: "📱 Share my phone number", request_contact: true }],
  ],
  resize_keyboard: true,
  one_time_keyboard: true,
};

async function handleContact(message: any) {
  const token = verificationToken();

  if (!token) return;

  const chatId = message.chat.id;

  const reply = (text: string) =>
    call(token, "sendMessage", {
      chat_id: chatId,
      text,
      reply_markup: { remove_keyboard: true },
    });

  // Only accept the Telegram user's own phone contact.
  if (
    !message.contact?.user_id ||
    message.contact.user_id !== message.from?.id
  ) {
    await reply(
      "Please use the button to share your OWN phone number.",
    );
    return;
  }

  const phone = normalizeIntlPhone(
    String(message.contact.phone_number ?? ""),
  );

  if (!phone) {
    await reply(
      "Sorry, that phone number does not look right. Please share the number of your own Telegram account.",
    );
    return;
  }

  const user = await prisma.user.findUnique({
    where: { phone },
  });

  // If the server restarted after /start, guess from the account: existing users reset,
  // new numbers register.
  const purpose = purposes.get(String(chatId)) ?? (user ? "reset" : "register");

  // ----------------------------------------------------------
  // REGISTRATION PHONE VERIFICATION
  // ----------------------------------------------------------

  if (purpose === "register") {
    if (user) {
      await reply(
        "This phone number already has a Meatigo account. Go to the website and log in, or use Forgot Password.",
      );
      return;
    }

    const now = new Date();

    // Find the most recent verification request.
    const previous =
      await prisma.phoneVerification.findFirst({
        where: { phoneNumber: phone },
        orderBy: { createdAt: "desc" },
      });

    // 60-second resend cooldown.
    if (previous?.createdAt) {
      const elapsed =
        now.getTime() - previous.createdAt.getTime();

      const cooldownRemaining = 60_000 - elapsed;

      if (cooldownRemaining > 0) {
        const seconds = Math.ceil(
          cooldownRemaining / 1000,
        );

        await reply(
          `Please wait ${seconds} seconds before requesting another verification code.`,
        );

        return;
      }
    }

    // Remove old codes so they cannot become valid again.
    await prisma.phoneVerification.deleteMany({
      where: { phoneNumber: phone },
    });

    // Generate a random six-digit code.
    const code = generateRegistrationCode();

    // Store only the HMAC hash, never the plain code.
    await prisma.phoneVerification.create({
      data: {
        phoneNumber: phone,
        telegramId: String(message.from.id),
        otpHash: hashRegistrationCode(phone, code),
        otpExpiresAt: new Date(
          now.getTime() + 15 * 60 * 1000,
        ),
        attempts: 0,
        contactVerified: true,
        verified: false,
      },
    });

    await reply(
      `Your Meatigo sign-up code is:\n\n${code}\n\nType it on the sign-up page. It expires in 15 minutes. Do not share this code with anyone.`,
    );

    return;
  }

  // ----------------------------------------------------------
  // PASSWORD RESET
  // ----------------------------------------------------------

  if (!user || !user.isActive) {
    await reply(
      "No Meatigo account uses this phone number yet. Please sign up on the website first.",
    );

    return;
  }

  // Link this Telegram chat to the user's account.
  let linked = false;

  try {
    await prisma.user.update({
      where: { id: user.id },
      data: { telegramChatId: String(chatId) },
    });

    linked = true;
  } catch (error) {
    console.error(
      "Could not link Telegram chat:",
      error instanceof Error ? error.message : error,
    );
  }

  if (linked) {
    await call(token, "sendMessage", {
      chat_id: chatId,
      text:
        "✅ Telegram is linked to your Meatigo account. From now on, your codes arrive here automatically.",
    });
  }

  await reply(
    `Your Meatigo password reset code is:\n\n${resetCode(user, currentWindow())}\n\nOn the website, choose Forgot Password, type your phone number, this code and a new password. It works for 15 minutes. If you did not ask for this, ignore it.`,
  );
}

const SIGNUP_BUTTON = "🆕 Sign-up code";
const RESET_BUTTON = "🔑 Forgot password code";

async function handleVerificationUpdate(update: any) {
  const message = update.message;

  if (message?.contact) {
    await handleContact(message);
    return;
  }

  const text: string = typeof message?.text === "string" ? message.text : "";
  const startMatch = text.match(/^\/start(?:@\w+)?\s+(reset|register)\b/);
  const pickedRegister = text.includes(SIGNUP_BUTTON);
  const pickedReset = text.includes(RESET_BUTTON);

  if (startMatch || pickedRegister || pickedReset) {
    const purpose: "reset" | "register" = startMatch
      ? (startMatch[1] as "reset" | "register")
      : pickedRegister
        ? "register"
        : "reset";
    purposes.set(String(message.chat.id), purpose);

    await call(verificationToken()!, "sendMessage", {
      chat_id: message.chat.id,
      text:
        purpose === "register"
          ? "Welcome to Meatigo! Tap the button below to share your phone number and I will send your sign-up code."
          : "Meatigo password help. Tap the button below to share your phone number and I will send your reset code.",
      reply_markup: askForPhone,
    });

    return;
  }

  if (text && /^\/(start|id)(?:@\w+)?\b/.test(text)) {
    await call(verificationToken()!, "sendMessage", {
      chat_id: message.chat.id,
      text: "Welcome to Meatigo! What do you need?",
      reply_markup: {
        keyboard: [[{ text: SIGNUP_BUTTON }], [{ text: RESET_BUTTON }]],
        resize_keyboard: true,
      },
    });
  }
}

// ============================================================
// PAYMENT BOT
// Payment notifications and Confirm / Reject buttons
// ============================================================

const money = (cents: number) =>
  `$${(cents / 100).toFixed(2)}`;

// Called when the customer presses "I have paid".
export async function notifyPaymentClaimed(
  paymentId: string,
) {
  const token = paymentToken();

  try {
    if (!token || !adminChat()) return;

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

    await call(token, "sendMessage", {
      chat_id: adminChat(),
      text,
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: "✅ Confirm",
              callback_data: `ok:${paymentId}`,
            },
            {
              text: "❌ Reject",
              callback_data: `no:${paymentId}`,
            },
          ],
        ],
      },
    });
  } catch (error) {
    console.error(
      "Payment bot notify failed:",
      error instanceof Error ? error.message : error,
    );
  }
}

async function rejectPayment(paymentId: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
  });

  if (!payment) {
    throw new Error("Payment not found");
  }

  if (payment.status === "PAID") {
    throw new Error("Already confirmed");
  }

  await prisma.$transaction([
    prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: "FAILED",
        note: "Rejected via Telegram",
      },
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

async function handlePaymentUpdate(update: any) {
  const token = paymentToken();

  if (!token) return;

  const message = update.message;

  if (message?.text && /^\/(start|id)(?:@\w+)?\b/.test(message.text)) {
    const chatId = String(message.chat.id);
    const isAdmin = chatId === adminChat();

    await call(token, "sendMessage", {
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
    await call(token, "answerCallbackQuery", {
      callback_query_id: query.id,
      text: "Not allowed.",
    });

    return;
  }

  const [action, paymentId] = String(query.data).split(":");

  try {
    if (action === "ok") {
      await markPaymentPaid(
        paymentId,
        null,
        "Confirmed via Telegram",
      );
    } else if (action === "no") {
      await rejectPayment(paymentId);
    } else {
      return;
    }

    await call(token, "answerCallbackQuery", {
      callback_query_id: query.id,
      text:
        action === "ok"
          ? "Payment confirmed"
          : "Payment rejected",
    });

    await call(token, "editMessageText", {
      chat_id: query.message.chat.id,
      message_id: query.message.message_id,
      text:
        `${query.message.text}\n\n` +
        `${action === "ok" ? "✅ CONFIRMED" : "❌ REJECTED"}`,
    });
  } catch (error) {
    await call(token, "answerCallbackQuery", {
      callback_query_id: query.id,
      text:
        error instanceof Error
          ? error.message
          : "Something went wrong",
      show_alert: true,
    });
  }
}

// ============================================================
// SEPARATE POLLING FOR EACH BOT
// ============================================================

const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function pollBot(
  token: string,
  label: string,
  handler: (update: any) => Promise<void>,
) {
  // Telegram can be unreachable for a moment right after a restart. Keep trying instead of giving up
  // for good, waiting a little longer each time (5s, 10s, ... up to 60s).
  for (let attempt = 1; ; attempt++) {
    try {
      await call(token, "deleteWebhook", {});
      break;
    } catch (error) {
      console.error(
        `${label} bot setup failed (try ${attempt}), will retry:`,
        error instanceof Error ? error.message : error,
      );
      await sleep(Math.min(5000 * attempt, 60000));
    }
  }

  console.log(`${label} Telegram bot is on`);

  let offset = 0;

  for (;;) {
    try {
      const updates = await call(token, "getUpdates", {
        offset,
        timeout: 25,
        allowed_updates: [
          "message",
          "callback_query",
        ],
      });

      for (const update of updates) {
        offset = update.update_id + 1;

        await handler(update).catch((error) => {
          console.error(
            `${label} Telegram handler:`,
            error instanceof Error ? error.message : error,
          );
        });
      }
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      console.error(`${label} Telegram polling:`, text);

      // 409 means another copy of the server is polling the same bot (for example during a deploy).
      // Wait longer so the old copy can stop and we do not fight over the bot.
      await sleep(text.includes("409") ? 15000 : 5000);
    }
  }
}

let botsStarted = false;

// Keep this function name so your existing index.ts can still call it.
export async function startTelegramBot() {
  if (botsStarted) return;

  botsStarted = true;

  const payment = paymentToken();
  const verification = verificationToken();

  if (!payment) {
    console.log("Payment bot is off (no TELEGRAM_PAYMENT_BOT_TOKEN)");
  } else {
    void pollBot(
      payment,
      "Payment",
      handlePaymentUpdate,
    );
  }

  if (!verification) {
    console.log(
      "Verification bot is off (no TELEGRAM_VERIFICATION_BOT_TOKEN)",
    );
  } else if (verification === payment) {
    console.error(
      "TELEGRAM_VERIFICATION_BOT_TOKEN must be a DIFFERENT bot from the payment bot. Verification is off.",
    );
  } else {
    try {
      const me = await call(verification, "getMe", {});
      verificationBotUsername = me.username ?? null;
    } catch (error) {
      console.error(
        "Could not get verification bot username:",
        error instanceof Error ? error.message : error,
      );
    }

    void pollBot(
      verification,
      "Verification",
      handleVerificationUpdate,
    );
  }
}
