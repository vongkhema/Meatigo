import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(8),
  seller: z.boolean().optional(),
  farmName: z.string().trim().min(2).max(60).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function signToken(user: { id: string; role: string }) {
  return jwt.sign({ role: user.role }, process.env.JWT_ACCESS_SECRET!, {
    subject: user.id,
    expiresIn: "2h",
  });
}

function publicUser(u: { id: string; name: string; email: string; role: string }, farm?: { status: string } | null) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, sellerStatus: farm ? farm.status.toLowerCase() : undefined };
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
  const { name, phone, password } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return res.status(409).json({
      success: false,
      error: { code: "EMAIL_TAKEN", message: "This email is already registered" },
    });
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

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
    include: { farm: true },
  });
  if (!user || !user.isActive) return res.status(401).json(invalid);

  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) return res.status(401).json(invalid);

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