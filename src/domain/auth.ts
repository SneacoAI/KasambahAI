/**
 * Sign-in rules that need no network, so they can be tested on their own.
 * Owners sign in with an email; helpers hold a server-made session from a QR code.
 */

/** Helper sessions use internal addresses on this reserved domain; nobody may sign in with one. */
export const INTERNAL_EMAIL_DOMAIN = '@internal.kasambahai.invalid';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ActorType = 'owner_email' | 'helper_qr';

export type EmailCheck = { ok: true; email: string } | { ok: false; reason: 'empty' | 'invalid' };

export function normalizeOwnerEmail(input: string): EmailCheck {
  const email = (input ?? '').trim().toLowerCase();
  if (email === '') return { ok: false, reason: 'empty' };
  if (!EMAIL_PATTERN.test(email) || email.endsWith(INTERNAL_EMAIL_DOMAIN)) return { ok: false, reason: 'invalid' };
  return { ok: true, email };
}

/**
 * After an email link is verified: does an email change still wait for the other address?
 * With double confirmation the first link returns no session and no user at all, so a
 * missing session on an email_change link means one more step is left.
 */
export function emailChangePending(
  type: string,
  data: { session: unknown; user: { new_email?: string | null } | null },
): boolean {
  return type === 'email_change' && (!data.session || Boolean(data.user?.new_email));
}

/**
 * Should this browser drop its session after the server refused to load the person's profile?
 * `not_signed_in` means the token is dead for anyone. A helper session also answers `not_found`
 * once the owner turns access off or the helper reconnects on another phone; the token stays
 * valid for up to an hour but can no longer reach anything.
 */
export function sessionEnded(actorType: ActorType, code: string): boolean {
  return code === 'not_signed_in' || (actorType === 'helper_qr' && code === 'not_found');
}
