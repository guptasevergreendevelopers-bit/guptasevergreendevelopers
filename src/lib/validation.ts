// Pure helpers. Used by the Convex mutation (source of truth) AND by the
// website forms (instant feedback). No Convex imports here on purpose.

export const LIMITS = {
  name: 80,
  location: 120,
  projectType: 120,
  area: 60,
  estimate: 60,
  message: 1500,
  email: 120,
  pageUrl: 300,
} as const;

/** Returns a 10-digit Indian mobile number, or null if it is not valid. */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function isValidEmail(input: string): boolean {
  return input.length <= LIMITS.email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input);
}

/** Trim, collapse inner whitespace/control chars (keeps newlines if multiline). */
export function clean(input: string, multiline = false): string {
  const noControl = input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  const t = noControl.trim();
  return multiline ? t : t.replace(/\s+/g, " ");
}
