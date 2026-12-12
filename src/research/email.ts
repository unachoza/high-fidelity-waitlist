/** Optional tester email. Deliberately simple: one @, no spaces, a dot in the domain. */
export const EMAIL_MAX_LENGTH = 254;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type EmailCheck = { ok: true; value: string } | { ok: false; value: string };

/** Empty is valid (the field is optional). Returns the trimmed value. */
export function checkEmail(raw: string): EmailCheck {
  const value = raw.trim();
  if (value === '') return { ok: true, value };
  return value.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(value) ? { ok: true, value } : { ok: false, value };
}
