// Cambodian phone numbers: accepts 012345678, 012 345 678, +855 12 345 678, 85512345678.
// Stored as digits only with the 855 country code, e.g. 85512345678.
export function normalizePhone(input: string): string | null {
  let d = input.replace(/\D/g, "");
  if (d.startsWith("855")) d = d.slice(3);
  else if (d.startsWith("0")) d = d.slice(1);
  if (d.length < 8 || d.length > 9) return null;
  if (d.startsWith("0")) return null;
  return `855${d}`;
}

export const PHONE_EMAIL_DOMAIN = "phone.meatigo.local";
export const isPhoneOnlyEmail = (email: string) => email.endsWith(`@${PHONE_EMAIL_DOMAIN}`);
