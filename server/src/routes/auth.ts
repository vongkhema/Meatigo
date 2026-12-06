import crypto from "node:crypto";
import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authenticate } from "../middleware/auth.js";
import { sendMail } from "../lib/mailer.js";
import {
  CODE_WINDOW_MS,
  acceptableWindows,
  codeMatches,
  currentWindow,
  resetCode,
  verificationCodeHash,
} from "../lib/codes.js";
import { getBotUsername, sendTelegram } from "../lib/telegram.js";
import { PHONE_EMAIL_DOMAIN, isPhoneOnlyEmail, normalizePhone } from "../lib/phone.js";

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.union([z.string().email(), z.literal("")]).optional(),
  phone: z.string().optional(),
  password: z.string().min(8),
  seller: z.boolean().optional(),
  phoneCode: z.string().optional(),
  farmName: z.string().trim().min(2).max(60).optional(),
});

// "email" may hold an email address or a phone number.
const loginSchema = z.object({
  email: z.string().min(3).max(200),
  password: z.string().min(1),
});

const verificationRequired = () => process.env.REQUIRE_PHONE_VERIFICATION !== "false" && !!getBotUsername();

const COMMON_PASSWORDS = new Set([
  "12345678", "123456789", "1234567890", "11111111", "00000000", "87654321", "password", "password1",
  "password123", "qwertyui", "qwerty123", "iloveyou", "abc12345", "12341234", "meatigo123", "meatigo1",
]);
function weakPassword(password: string) {
  const p = password.toLowerCase();
  return COMMON_PASSWORDS.has(p) || /^(.)\1+$/.test(p) || p === "12345678".slice(0, p.length);
}
const weakPasswordResponse = {
  success: false,
  error: { code: "WEAK_PASSWORD", message: "Please choose a stronger password (not 12345678 or the same character repeated)." },
};

// Lock an account for 15 minutes after 8 wrong passwords, whatever the IP address.
const loginFails = new Map<string, { count: number; first: number }>();
const LOGIN_LOCK_MS = 15 * 60 * 1000;
const lockedOut = (key: string) => {
  const f = loginFails.get(key);
  return !!f && Date.now() - f.first < LOGIN_LOCK_MS && f.count >= 8;
};
function noteLoginFailure(key: string) {
  const f = loginFails.get(key);
  const now = Date.now();
  if (!f || now - f.first >= LOGIN_LOCK_MS) loginFails.set(key, { count: 1, first: now });
  else f.count += 1;
}

async function findByIdentifier(identifier: string) {
  const value = identifier.trim();
  if (value.includes("@")) {
    return prisma.user.findUnique({ where: { email: value.toLowerCase() }, include: { farm: true } });
  }
  const phone = normalizePhone(value);
  if (!phone) return null;
  return prisma.user.findUnique({ where: { phone }, include: { farm: true } });
}

function signToken(user: { id: string; role: string }) {
  return jwt.sign({ role: user.role }, process.env.JWT_ACCESS_SECRET!, {
    subject: user.id,
    expiresIn: "2h",
  });
}

function publicUser(
  u: { id: string; name: string; email: string; phone?: string | null; role: string },
  farm?: { status: string } | null,
) {
  return {
    id: u.id,
    name: u.name,
    email: isPhoneOnlyEmail(u.email) ? "" : u.email,
    phone: u.phone ?? undefined,
    role: u.role,
    sellerStatus: farm ? farm.status.toLowerCase() : undefined,
  };
}

router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Please check your details",
        details: parsed.error.flatten().fieldErrors,
      },
    });
  }
  const { name, password } = parsed.data;
  if (weakPassword(password)) return res.status(422).json(weakPasswordResponse);
  const rawPhone = (parsed.data.phone ?? "").trim();
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  if (rawPhone && !phone) {
    return res.status(422).json({
      success: false,
      error: { code: "INVALID_PHONE", message: "Enter a valid Cambodian phone number, for example 012 345 678." },
    });
  }
  // Require a live Telegram-issued code whenever phone verification is enabled.
  const requireVerify = verificationRequired();
  let verificationId: string | null = null;
  if (requireVerify) {
    const given = (parsed.data.phoneCode ?? "").trim();
    const verification = phone && /^\d{6}$/.test(given)
      ? await prisma.phoneVerification.findFirst({
          where: { phone, usedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: "desc" },
        })
      : null;

    if (!verification) {
      return res.status(422).json({
        success: false,
        error: { code: "PHONE_NOT_VERIFIED", message: "Get a new 6-digit code from the Meatigo Telegram bot. Codes expire after 15 minutes." },
      });
    }
    if (verification.attempts >= 5) {
      return res.status(429).json({
        success: false,
        error: { code: "TOO_MANY_CODE_ATTEMPTS", message: "Too many incorrect codes. Open the Telegram bot and request a new code." },
      });
    }
    if (!codeMatches(verification.codeHash, verificationCodeHash(phone!, given))) {
      await prisma.phoneVerification.update({
        where: { id: verification.id },
        data: { attempts: { increment: 1 } },
      });
      return res.status(422).json({
        success: false,
        error: { code: "PHONE_NOT_VERIFIED", message: "That code is incorrect. Please check Telegram and try again." },
      });
    }
    verificationId = verification.id;
  }
  const realEmail = (parsed.data.email ?? "").trim().toLowerCase();
  if (!realEmail && !phone) {
    return res.status(422).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Enter a phone number or an email address." },
    });
  }
  // Phone-only accounts get a private placeholder address (never shown or emailed).
  const email = realEmail || `${phone}@${PHONE_EMAIL_DOMAIN}`;

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return res.status(409).json({
      success: false,
      error: { code: "EMAIL_TAKEN", message: "This email is already registered" },
    });
  }
  if (phone && (await prisma.user.findUnique({ where: { phone } }))) {
    return res.status(409).json({
      success: false,
      error: { code: "PHONE_TAKEN", message: "This phone number is already registered" },
    });
  }

  // Consume the code atomically so it cannot be replayed or used by two registrations.
  if (verificationId) {
    const consumed = await prisma.phoneVerification.updateMany({
      where: {
        id: verificationId,
        phone: phone!,
        usedAt: null,
        expiresAt: { gt: new Date() },
        attempts: { lt: 5 },
      },
      data: { usedAt: new Date() },
    });
    if (consumed.count !== 1) {
      return res.status(422).json({
        success: false,
        error: { code: "PHONE_NOT_VERIFIED", message: "That code has expired or was already used. Request a new code in Telegram." },
      });
    }
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const farmName = parsed.data.farmName || `${name} Farm`;
  const taken = await prisma.farm.findUnique({ where: { name: farmName } });
  const farmData = {
    name: taken ? `${farmName} ${Math.floor(100 + Math.random() * 900)}` : farmName,
    status: "PENDING" as const,
    sellerType: "Farm",
  };
  const user = await prisma.user.create({
    data: {
      name, email, phone, passwordHash,
      ...(parsed.data.seller ? { role: "SELLER" as const, farm: { create: farmData } } : {}),
    },
    include: { farm: true },
  });

  res.status(201).json({
    success: true,
    data: { token: signToken(user), user: publicUser(user, user.farm) },
  });
});

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  const invalid = {
    success: false,
    error: { code: "INVALID_CREDENTIALS", message: "Wrong email or password" },
  };
  if (!parsed.success) return res.status(401).json(invalid);

  const failKey = parsed.data.email.trim().toLowerCase().replace(/\s+/g, "");
  if (lockedOut(failKey)) {
    return res.status(429).json({
      success: false,
      error: { code: "TOO_MANY_REQUESTS", message: "Too many wrong passwords. Please wait 15 minutes, or use Forgot Password." },
    });
  }
  const user = await findByIdentifier(parsed.data.email);
  if (!user || !user.isActive) {
    noteLoginFailure(failKey);
    return res.status(401).json(invalid);
  }

  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) {
    noteLoginFailure(failKey);
    return res.status(401).json(invalid);
  }
  loginFails.delete(failKey);

  // Admin accounts may only sign in through the admin portal, and the admin
  // portal accepts nothing else. Same generic error so nothing is revealed.
  const isAdmin = user.role === "ADMIN";
  const adminPortal = req.body?.portal === "admin";
  if (isAdmin !== adminPortal) return res.status(401).json(invalid);

  res.json({
    success: true,
    data: { token: signToken(user), user: publicUser(user, user.farm) },
  });
});

// ---- Password reset (6-digit emailed code, no database table needed) ----
// The code is an HMAC of the user id, their current password hash and a 15-minute
// window. It stops working as soon as the password changes, so it is single-use.
const resetAttempts = new Map<string, { count: number; first: number }>();
const RESET_WINDOW_MS = CODE_WINDOW_MS;

const forgotSchema = z.object({ email: z.string().min(3).max(200) });
const resetSchema = z.object({
  email: z.string().min(3).max(200),
  code: z.string().regex(/^\d{6}$/),
  password: z.string().min(8).max(200),
});

router.post("/forgot", async (req, res) => {
  const ok = { success: true, data: { sent: true } };
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) return res.json(ok);
  const user = await findByIdentifier(parsed.data.email);
  // Same answer whether or not the account exists, so emails cannot be probed.
  // Phone-only accounts have no mailbox: an administrator resets those by hand.
  if (user && user.isActive) {
    const code = resetCode(user, currentWindow());
    const chat = (user as { telegramChatId?: string | null }).telegramChatId;
    if (chat) {
      await sendTelegram(
        chat,
        `Your Meatigo password reset code is:\n\n${code}\n\nType it on the website. It works for 15 minutes. If you did not ask for this, ignore it.`,
      );
    }
    if (!isPhoneOnlyEmail(user.email)) await sendMail(
      user.email,
      "Your Meatigo password reset code",
      `<p>Hello ${user.name},</p><p>Your Meatigo password reset code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>It works for about 15 minutes. If you did not ask for this, you can ignore this email.</p>`,
      `Your Meatigo password reset code is ${code}. It works for about 15 minutes. If you did not ask for this, ignore this email.`,
    );
  }
  res.json(ok);
});

router.post("/reset", async (req, res) => {
  const bad = { success: false, error: { code: "INVALID_CODE", message: "That code is wrong or has expired." } };
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: { code: "VALIDATION", message: "Enter the 6-digit code and a new password of at least 8 characters." },
    });
  }
  if (weakPassword(parsed.data.password)) return res.status(422).json(weakPasswordResponse);
  const attemptKey = parsed.data.email.trim().toLowerCase().replace(/\s+/g, "");
  const now = Date.now();
  const tries = resetAttempts.get(attemptKey);
  if (tries && now - tries.first < RESET_WINDOW_MS && tries.count >= 5) {
    return res.status(429).json({
      success: false,
      error: { code: "TOO_MANY_REQUESTS", message: "Too many wrong codes. Please request a new code later." },
    });
  }
  const user = await findByIdentifier(parsed.data.email);
  const valid =
    !!user &&
    user.isActive &&
    acceptableWindows().some((w) => codeMatches(resetCode(user, w), parsed.data.code));
  if (!valid) {
    const fresh = !tries || now - tries.first >= RESET_WINDOW_MS;
    resetAttempts.set(attemptKey, fresh ? { count: 1, first: now } : { count: tries.count + 1, first: tries.first });
    return res.status(400).json(bad);
  }
  resetAttempts.delete(attemptKey);
  await prisma.user.update({
    where: { id: user!.id },
    data: { passwordHash: await bcrypt.hash(parsed.data.password, 12) },
  });
  res.json({ success: true, data: { reset: true } });
});

// What the login page may offer (Telegram bot, Google button, phone verification).
router.get("/config", (_req, res) => {
  res.json({
    success: true,
    data: {
      telegramBot: getBotUsername(),
      googleClientId: process.env.GOOGLE_CLIENT_ID || null,
      requirePhoneVerification: verificationRequired(),
    },
  });
});

// Sign in with Google. Google proves the email is real; we only trust the token
// after Google's own tokeninfo endpoint confirms it for OUR client id.
router.post("/google", async (req, res) => {
  const bad = { success: false, error: { code: "GOOGLE_FAILED", message: "Google sign-in did not work. Please try again." } };
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const credential = typeof req.body?.credential === "string" ? req.body.credential : "";
  if (!clientId || !credential) return res.status(400).json(bad);
  try {
    const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!r.ok) return res.status(401).json(bad);
    const t = (await r.json()) as { aud?: string; email?: string; email_verified?: string | boolean; name?: string };
    const verified = t.email_verified === true || t.email_verified === "true";
    if (t.aud !== clientId || !t.email || !verified) return res.status(401).json(bad);
    const email = t.email.toLowerCase();
    let user = await prisma.user.findUnique({ where: { email }, include: { farm: true } });
    if (user && (user.role === "ADMIN" || user.role === "STAFF")) return res.status(401).json(bad);
    if (user && !user.isActive) return res.status(401).json(bad);
    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          name: (t.name || email.split("@")[0]).slice(0, 80),
          passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 12),
        },
        include: { farm: true },
      });
    }
    res.json({ success: true, data: { token: signToken(user), user: publicUser(user, user.farm) } });
  } catch {
    res.status(502).json(bad);
  }
});

router.get("/me", authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id }, include: { farm: true } });
  if (!user) {
    return res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Please log in" },
    });
  }
  res.json({ success: true, data: { user: publicUser(user, user.farm) } });
});

export default router;