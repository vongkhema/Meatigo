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
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function signToken(user: { id: string; role: string }) {
  return jwt.sign({ role: user.role }, process.env.JWT_ACCESS_SECRET!, {
    subject: user.id,
    expiresIn: "15m",
  });
}

function publicUser(u: { id: string; name: string; email: string; role: string }) {
  return { id: u.id, name: u.name, email: u.email, role: u.role };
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
  const user = await prisma.user.create({
    data: { name, email, phone, passwordHash },
  });

  res.status(201).json({
    success: true,
    data: { token: signToken(user), user: publicUser(user) },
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
  });
  if (!user || !user.isActive) return res.status(401).json(invalid);

  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) return res.status(401).json(invalid);

  res.json({
    success: true,
    data: { token: signToken(user), user: publicUser(user) },
  });
});

router.get("/me", authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) {
    return res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Please log in" },
    });
  }
  res.json({ success: true, data: { user: publicUser(user) } });
});

export default router;