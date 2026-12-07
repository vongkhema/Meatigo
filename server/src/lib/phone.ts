// Cambodian phone numbers: accepts 012345678, 012 345 678, +855 12 345 678, 85512345678.
// Stored as digits only with the 855 country code, e.g. 85512345678.
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  let d = trimmed.replace(/\D/g, "");
  // "+66 81 234 5678" style: a number from another country, kept as full international digits.
  if (trimmed.startsWith("+") && !d.startsWith("855")) {
    return d.length >= 8 && d.length <= 15 && !d.startsWith("0") ? d : null;
  }
  if (d.startsWith("855")) d = d.slice(3);
  else if (d.startsWith("0")) d = d.slice(1);
  if (d.length < 8 || d.length > 9) return null;
  if (d.startsWith("0")) return null;
  return `855${d}`;
}

// Telegram always gives the full international number (with or without "+").
export const normalizeIntlPhone = (input: string) => normalizePhone(`+${input.replace(/\D/g, "")}`);

// Shows a stored number the way people write it: 012 345 678 for Cambodia, +66... for others.
export const displayPhone = (phone: string) => (phone.startsWith("855") ? `0${phone.slice(3)}` : `+${phone}`);

export const PHONE_EMAIL_DOMAIN = "phone.meatigo.local";
export const isPhoneOnlyEmail = (email: string) => email.endsWith(`@${PHONE_EMAIL_DOMAIN}`);
