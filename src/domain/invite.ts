/**
 * QR invitation payloads. The QR carries an app link with an opaque single-use token:
 * no household id, owner id or phone number is ever encoded.
 */
export const JOIN_SCHEME = 'kasambahai';
const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

export function buildJoinLink(token: string): string {
  return `${JOIN_SCHEME}://join?t=${token}`;
}

/** Accepts a scanned join link or a pasted code. Returns the token, or null if it is not one of ours. */
export function parseJoinPayload(payload: string | null | undefined): string | null {
  const raw = (payload ?? '').trim();
  if (raw === '') return null;
  const lowered = raw.toLowerCase();
  if (TOKEN_PATTERN.test(lowered)) return lowered;
  const match = /^kasambahai:\/\/join\/?\?(?:.*&)?t=([0-9a-fA-F]{64})(?:&.*)?$/.exec(raw);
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
