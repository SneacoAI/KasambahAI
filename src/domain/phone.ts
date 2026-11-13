/**
 * Philippine mobile numbers, normalised to E.164 (+639XXXXXXXXX).
 * The number typed here is only a request for a code; the verified phone on the Auth
 * identity is the single source of truth afterwards.
 */
export type PhoneResult = { ok: true; e164: string } | { ok: false; reason: 'empty' | 'invalid' };

export function normalizePhMobile(input: string): PhoneResult {
  const raw = (input ?? '').trim();
  if (raw === '') return { ok: false, reason: 'empty' };
  if (/[^\d+\s().-]/.test(raw)) return { ok: false, reason: 'invalid' };
  if (raw.indexOf('+') > 0) return { ok: false, reason: 'invalid' };

  const digits = raw.replace(/\D/g, '');
  let national: string;
  if (raw.startsWith('+')) {
    if (!digits.startsWith('63')) return { ok: false, reason: 'invalid' };
    national = digits.slice(2);
  } else if (digits.startsWith('63') && digits.length === 12) {
    national = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    national = digits.slice(1);
  } else {
    national = digits;
  }
  if (!/^9\d{9}$/.test(national)) return { ok: false, reason: 'invalid' };
  return { ok: true, e164: `+63${national}` };
}

/** +639171234567 -> 0917 123 4567 for display. Returns the input unchanged if it is not PH E.164. */
export function formatPhMobile(e164: string | null | undefined): string {
  if (!e164) return '';
  const m = /^\+63(9\d{2})(\d{3})(\d{4})$/.exec(e164);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : e164;
}
