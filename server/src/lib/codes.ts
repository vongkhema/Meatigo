import crypto from "node:crypto";

// Stateless 6-digit codes (HMAC of the server secret), valid for about 15 minutes.
export const CODE_WINDOW_MS = 15 * 60 * 1000;
export const currentWindow = () => Math.floor(Date.now() / CODE_WINDOW_MS);

function sixDigits(input: string) {
  const hex = crypto.createHmac("sha256", process.env.JWT_ACCESS_SECRET!).update(input).digest("hex");
  return String(parseInt(hex.slice(0, 8), 16) % 1_000_000).padStart(6, "0");
}

// Reset code: stops working as soon as the password changes (single use).
export const resetCode = (user: { id: string; passwordHash: string }, window: number) =>
  sixDigits(`reset:${user.id}:${user.passwordHash}:${window}`);

// Proves a phone number belongs to the person (delivered only by the Telegram bot).
export const registerCode = (phone: string, window: number) => sixDigits(`register:${phone}:${window}`);

export function codeMatches(expected: string, given: string) {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const acceptableWindows = () => [currentWindow(), currentWindow() - 1];

// Registration OTP: random six-digit code, stored as an HMAC hash.
export const generateRegistrationCode = () =>
  String(crypto.randomInt(100000, 1000000));

export const hashRegistrationCode = (phone: string, code: string) =>
  crypto
    .createHmac("sha256", process.env.JWT_ACCESS_SECRET!)
    .update(`register:${phone}:${code}`)
    .digest("hex");
