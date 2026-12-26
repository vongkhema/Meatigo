
import crypto from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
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
  hashRegistrationCode,
  resetCode,
} from "../lib/codes.js";
import { getBotUsername, sendTelegram } from "../lib/telegram.js";
import {
  PHONE_EMAIL_DOMAIN,
  isPhoneOnlyEmail,
  normalizePhone,
} from "../lib/phone.js";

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

const verificationRequired = () =>
  process.env.REQUIRE_PHONE_VERIFICATION !== "false" &&
  !!getBotUsername();

const COMMON_PASSWORDS = new Set([
  "12345678",
  "123456789",
  "1234567890",
  "11111111",
  "00000000",
  "87654321",
  "password",
  "password1",
  "password123",
  "qwertyui",
  "qwerty123",
  "iloveyou",
  "abc12345",
  "12341234",
  "meatigo123",
  "meatigo1",
]);

function weakPassword(password: string) {
  const p = password.toLowerCase();
  return (
    COMMON_PASSWORDS.has(p) ||
    /^(.)\1+$/.test(p) ||
    p === "12345678".slice(0, p.length)
  );
}

const weakPasswordResponse = {
  success: false,
  error: {
    code: "WEAK_PASSWORD",
    message:
      "Please choose a stronger password (not 12345678 or the same character repeated).",
  },
};

// Lock an account for 15 minutes after 8 wrong passwords.
const loginFails = new Map<string, { count: number; first: number }>();
const LOGIN_LOCK_MS = 15 * 60 * 1000;

const lockedOut = (key: string) => {
  const f = loginFails.get(key);
  return !!f && Date.now() - f.first < LOGIN_LOCK_MS && f.count >= 8;
};

function noteLoginFailure(key: string) {
  const f = loginFails.get(key);
  const now = Date.now();

  if (!f || now - f.first >= LOGIN_LOCK_MS) {
    loginFails.set(key, { count: 1, first: now });
  } else {
    f.count += 1;
  }
}

async function findByIdentifier(identifier: string) {
  const value = identifier.trim();

  if (value.includes("@")) {
    return prisma.user.findUnique({
      where: { email: value.toLowerCase() },
      include: { farm: true },
    });
  }

  const phone = normalizePhone(value);
  if (!phone) return null;

  return prisma.user.findUnique({
    where: { phone },
    include: { farm: true },
  });
}

function signToken(user: { id: string; role: string }) {
  return jwt.sign(
    { role: user.role },
    process.env.JWT_ACCESS_SECRET!,
    {
      subject: user.id,
      expiresIn: "2h",
    },
  );
}

function publicUser(
  u: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    role: string;
  },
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

// ============================================================
// REGISTER
// ============================================================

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

  if (weakPassword(password)) {
    return res.status(422).json(weakPasswordResponse);
  }

  const rawPhone = (parsed.data.phone ?? "").trim();
  const phone = rawPhone ? normalizePhone(rawPhone) : null;

  if (rawPhone && !phone) {
    return res.status(422).json({
      success: false,
      error: {
        code: "INVALID_PHONE",
        message:
          "Enter a valid phone number, for example 012 345 678 (Cambodia).",
      },
    });
  }

  // Phone verification is required whenever the Telegram bot is running.
  const requireVerify = verificationRequired();

  let verificationId: string | null = null;
  let verificationHash: string | null = null;

  if (requireVerify) {
    const given = (parsed.data.phoneCode ?? "").trim();

    if (!phone) {
      return res.status(422).json({
        success: false,
        error: {
          code: "PHONE_NOT_VERIFIED",
          message:
            "Enter your phone number and verify it through the Meatigo Telegram bot.",
        },
      });
    }

    const verification = await prisma.phoneVerification.findFirst({
      where: { phoneNumber: phone },
      orderBy: { createdAt: "desc" },
    });

    const now = new Date();

    if (
      !verification ||
      !verification.otpHash ||
      !verification.otpExpiresAt ||
      !verification.contactVerified ||
      verification.verified ||
      verification.otpExpiresAt.getTime() <= now.getTime()
    ) {
      return res.status(422).json({
        success: false,
        error: {
          code: "PHONE_NOT_VERIFIED",
          message:
            "Your verification code is missing or expired. Please request a new code through Telegram.",
        },
      });
    }

    const attempts = verification.attempts ?? 0;

    if (attempts >= 5) {
      return res.status(429).json({
        success: false,
        error: {
          code: "TOO_MANY_ATTEMPTS",
          message:
            "You have used all 5 attempts. Please request a new verification code.",
        },
      });
    }

    const validCode =
      /^\d{6}$/.test(given) &&
      codeMatches(
        verification.otpHash,
        hashRegistrationCode(phone, given),
      );

    if (!validCode) {
      // Increment attempts only while the code is still active.
      await prisma.phoneVerification.updateMany({
        where: {
          id: verification.id,
          otpHash: verification.otpHash,
          attempts: { lt: 5 },
          otpExpiresAt: { gt: now },
          contactVerified: true,
          verified: false,
        },
        data: {
          attempts: { increment: 1 },
        },
      });

      const updated = await prisma.phoneVerification.findUnique({
        where: { id: verification.id },
      });

      const remaining = Math.max(
        0,
        5 - (updated?.attempts ?? 5),
      );

      return res.status(remaining === 0 ? 429 : 422).json({
        success: false,
        error: {
          code:
            remaining === 0
              ? "TOO_MANY_ATTEMPTS"
              : "INVALID_PHONE_CODE",
          message:
            remaining === 0
              ? "You have used all 5 attempts. Please request a new verification code."
              : `Incorrect verification code. You have ${remaining} attempts remaining.`,
        },
      });
    }

    verificationId = verification.id;
    verificationHash = verification.otpHash;
  }

  const realEmail = (parsed.data.email ?? "").trim().toLowerCase();

  if (!realEmail && !phone) {
    return res.status(422).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Enter a phone number or an email address.",
      },
    });
  }

  // Phone-only accounts get a private placeholder address.
  const email = realEmail || `${phone}@${PHONE_EMAIL_DOMAIN}`;

  const exists = await prisma.user.findUnique({
    where: { email },
  });

  if (exists) {
    return res.status(409).json({
      success: false,
      error: {
        code: "EMAIL_TAKEN",
        message: "This email is already registered",
      },
    });
  }

  if (
    phone &&
    (await prisma.user.findUnique({
      where: { phone },
    }))
  ) {
    return res.status(409).json({
      success: false,
      error: {
        code: "PHONE_TAKEN",
        message: "This phone number is already registered",
      },
    });
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const farmName = parsed.data.farmName || `${name} Farm`;

  const taken = await prisma.farm.findUnique({
    where: { name: farmName },
  });

  const farmData = {
    name: taken
      ? `${farmName} ${Math.floor(100 + Math.random() * 900)}`
      : farmName,
    status: "PENDING" as const,
    sellerType: "Farm",
  };

  // Create the account and consume the verification code in one transaction.
  let user;

  try {
    user = await prisma.$transaction(async (tx) => {
      if (verificationId && verificationHash) {
        const consumed = await tx.phoneVerification.deleteMany({
          where: {
            id: verificationId,
            otpHash: verificationHash,
            otpExpiresAt: { gt: new Date() },
            attempts: { lt: 5 },
            contactVerified: true,
            verified: false,
          },
        });

        if (consumed.count !== 1) {
          throw new Error("PHONE_VERIFICATION_EXPIRED");
        }
      }

      return tx.user.create({
        data: {
          name,
          email,
          phone,
          passwordHash,
          ...(parsed.data.seller
            ? {
                role: "SELLER" as const,
                farm: { create: farmData },
              }
            : {}),
        },
        include: { farm: true },
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "PHONE_VERIFICATION_EXPIRED"
    ) {
      return res.status(422).json({
        success: false,
        error: {
          code: "PHONE_NOT_VERIFIED",
          message:
            "Your verification code has expired or has already been used. Please request a new code.",
        },
      });
    }

    throw error;
  }

  return res.status(201).json({
    success: true,
    data: {
      token: signToken(user),
      user: publicUser(user, user.farm),
    },
  });
});

// ============================================================
// LOGIN
// ============================================================

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);

  const invalid = {
    success: false,
    error: {
      code: "INVALID_CREDENTIALS",
      message: "Wrong email or password",
    },
  };

  if (!parsed.success) {
    return res.status(401).json(invalid);
  }

  const failKey = parsed.data.email
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");

  if (lockedOut(failKey)) {
    return res.status(429).json({
      success: false,
      error: {
        code: "TOO_MANY_REQUESTS",
        message:
          "Too many wrong passwords. Please wait 15 minutes, or use Forgot Password.",
      },
    });
  }

  const user = await findByIdentifier(parsed.data.email);

  if (!user || !user.isActive) {
    noteLoginFailure(failKey);
    return res.status(401).json(invalid);
  }

  const ok = await bcrypt.compare(
    parsed.data.password,
    user.passwordHash,
  );

  if (!ok) {
    noteLoginFailure(failKey);
    return res.status(401).json(invalid);
  }

  loginFails.delete(failKey);

  // Admin accounts may only sign in through the admin portal.
  const isAdmin = user.role === "ADMIN";
  const adminPortal = req.body?.portal === "admin";

  if (isAdmin !== adminPortal) {
    return res.status(401).json(invalid);
  }

  return res.json({
    success: true,
    data: {
      token: signToken(user),
      user: publicUser(user, user.farm),
    },
  });
});

// ============================================================
// PASSWORD RESET
// ============================================================

// The reset code is an HMAC of the user id, password hash and time window.
const resetAttempts = new Map<
  string,
  { count: number; first: number }
>();

const RESET_WINDOW_MS = CODE_WINDOW_MS;

const forgotSchema = z.object({
  email: z.string().min(3).max(200),
});

const resetSchema = z.object({
  email: z.string().min(3).max(200),
  code: z.string().regex(/^\d{6}$/),
  password: z.string().min(8).max(200),
});

router.post("/forgot", async (req, res) => {
  const ok = {
    success: true,
    data: { sent: true },
  };

  const parsed = forgotSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.json(ok);
  }

  const user = await findByIdentifier(parsed.data.email);

  // Same answer whether or not the account exists.
  if (user && user.isActive) {
    const code = resetCode(user, currentWindow());

    const chat = (
      user as { telegramChatId?: string | null }
    ).telegramChatId;

    if (chat) {
      await sendTelegram(
        chat,
        `Your Meatigo password reset code is:\n\n${code}\n\nType it on the website. It works for 15 minutes. If you did not ask for this, ignore it.`,
      );
    }

    if (!isPhoneOnlyEmail(user.email)) {
      await sendMail(
        user.email,
        "Your Meatigo password reset code",
        `<p>Hello ${user.name},</p><p>Your Meatigo password reset code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>It works for about 15 minutes. If you did not ask for this, you can ignore this email.</p>`,
        `Your Meatigo password reset code is ${code}. It works for about 15 minutes. If you did not ask for this, ignore this email.`,
      );
    }
  }

  return res.json(ok);
});

router.post("/reset", async (req, res) => {
  const bad = {
    success: false,
    error: {
      code: "INVALID_CODE",
      message: "That code is wrong or has expired.",
    },
  };

  const parsed = resetSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION",
        message:
          "Enter the 6-digit code and a new password of at least 8 characters.",
      },
    });
  }

  if (weakPassword(parsed.data.password)) {
    return res.status(422).json(weakPasswordResponse);
  }

  const attemptKey = parsed.data.email
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");

  const now = Date.now();
  const tries = resetAttempts.get(attemptKey);

  if (
    tries &&
    now - tries.first < RESET_WINDOW_MS &&
    tries.count >= 5
  ) {
    return res.status(429).json({
      success: false,
      error: {
        code: "TOO_MANY_REQUESTS",
        message:
          "Too many wrong codes. Please request a new code later.",
      },
    });
  }

  const user = await findByIdentifier(parsed.data.email);

  const valid =
    !!user &&
    user.isActive &&
    acceptableWindows().some((w) =>
      codeMatches(resetCode(user, w), parsed.data.code),
    );

  if (!valid) {
    const fresh =
      !tries || now - tries.first >= RESET_WINDOW_MS;

    resetAttempts.set(
      attemptKey,
      fresh
        ? { count: 1, first: now }
        : { count: tries.count + 1, first: tries.first },
    );

    return res.status(400).json(bad);
  }

  resetAttempts.delete(attemptKey);

  await prisma.user.update({
    where: { id: user!.id },
    data: {
      passwordHash: await bcrypt.hash(
        parsed.data.password,
        12,
      ),
    },
  });

  return res.json({
    success: true,
    data: { reset: true },
  });
});

// ============================================================
// AUTH CONFIGURATION
// ============================================================

router.get("/config", (_req, res) => {
  return res.json({
    success: true,
    data: {
      telegramBot: getBotUsername(),
      googleClientId: process.env.GOOGLE_CLIENT_ID || null,
      requirePhoneVerification: verificationRequired(),
    },
  });
});

// ============================================================
// GOOGLE SIGN-IN
// ============================================================

router.post("/google", async (req, res) => {
  const bad = {
    success: false,
    error: {
      code: "GOOGLE_FAILED",
      message:
        "Google sign-in did not work. Please try again.",
    },
  };

  const clientId = process.env.GOOGLE_CLIENT_ID;

  const credential =
    typeof req.body?.credential === "string"
      ? req.body.credential
      : "";

  if (!clientId || !credential) {
    return res.status(400).json(bad);
  }

  try {
    const r = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
    );

    if (!r.ok) {
      return res.status(401).json(bad);
    }

    const t = (await r.json()) as {
      aud?: string;
      email?: string;
      email_verified?: string | boolean;
      name?: string;
    };

    const verified =
      t.email_verified === true ||
      t.email_verified === "true";

    if (t.aud !== clientId || !t.email || !verified) {
      return res.status(401).json(bad);
    }

    const email = t.email.toLowerCase();

    let user = await prisma.user.findUnique({
      where: { email },
      include: { farm: true },
    });

    if (
      user &&
      (user.role === "ADMIN" || user.role === "STAFF")
    ) {
      return res.status(401).json(bad);
    }

    if (user && !user.isActive) {
      return res.status(401).json(bad);
    }

    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          name: (t.name || email.split("@")[0]).slice(0, 80),
          passwordHash: await bcrypt.hash(
            crypto.randomBytes(24).toString("hex"),
            12,
          ),
        },
        include: { farm: true },
      });
    }

    return res.json({
      success: true,
      data: {
        token: signToken(user),
        user: publicUser(user, user.farm),
      },
    });
  } catch {
    return res.status(502).json(bad);
  }
});

// ============================================================
// CURRENT USER
// ============================================================

router.get("/me", authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    include: { farm: true },
  });

  if (!user) {
    return res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Please log in",
      },
    });
  }

  return res.json({
    success: true,
    data: {
      user: publicUser(user, user.farm),
    },
  });
});

export default router;
