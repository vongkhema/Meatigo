// Resets an ADMIN account's password directly against the database.
// Usage (from repo root or backend/):
//   ADMIN_NEW_PASSWORD="YourNewStrongPassword" npx tsx backend/scripts/reset-admin-password.ts admin@example.com
// Requires DATABASE_URL to be set (and Prisma client generated).
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";

const email = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const newPassword = process.env.ADMIN_NEW_PASSWORD ?? process.argv[3] ?? "";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Run this script where DATABASE_URL points to your PostgreSQL database.");
  process.exit(1);
}

if (!email) {
  console.error("Usage: ADMIN_NEW_PASSWORD=\"...\" npx tsx backend/scripts/reset-admin-password.ts <admin-email>");
  process.exit(1);
}

if (newPassword.length < 8) {
  console.error("New password must be at least 8 characters long.");
  process.exit(1);
}

try {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, role: true },
  });

  if (!user) {
    console.error(`No user found with email: ${email}`);
    process.exit(1);
  }

  if (user.role !== "ADMIN") {
    console.error(`Refusing to reset: ${email} has role "${user.role}" (expected "ADMIN").`);
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
  });

  console.log(`Password updated for ADMIN account: ${user.email}`);
} finally {
  await prisma.$disconnect();
}
