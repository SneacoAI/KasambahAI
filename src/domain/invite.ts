/**
 * QR invitation payloads. The QR carries an HTTPS link to this web app with an opaque
 * single-use token: no household id, owner id, name or phone number is ever encoded.
 * The phone's own camera opens the link; the code under the QR is the manual fallback.
 */
const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

/** `origin` is the web app's own address, like https://app.example.ph (no trailing slash needed). */
export function buildJoinLink(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, '')}/join?t=${token}`;
}

/** Accepts a scanned or pasted join link, or the bare code. Returns the token, or null if it is not one of ours. */
export function parseJoinPayload(payload: string | null | undefined): string | null {
  const raw = (payload ?? '').trim();
  if (raw === '') return null;
  const lowered = raw.toLowerCase();
  if (TOKEN_PATTERN.test(lowered)) return lowered;
  const match = /^https?:\/\/[^/?#\s]+\/join\/?\?(?:[^#]*&)?t=([0-9a-fA-F]{64})(?:[&#].*)?$/.exec(raw);
  return match ? match[1].toLowerCase() : null;
}

/** Seconds left before an invitation expires, never negative. */
export function secondsLeft(expiresAt: string, now: Date = new Date()): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / 1000));
}

export function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
