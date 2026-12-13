import type { EmailOtpType } from '@supabase/supabase-js';

import { emailChangePending } from '@/domain/auth';
import { ApiError, asApiError } from '@/lib/api';
import { supabase } from '@/lib/supabase';

export { normalizeOwnerEmail, type EmailCheck } from '@/domain/auth';

/** Link types /auth/confirm accepts from the email templates. */
export const CONFIRM_TYPES = ['email', 'magiclink', 'signup', 'email_change'] as const;
export type ConfirmType = (typeof CONFIRM_TYPES)[number];

// The browser's own origin: it must match a redirect URL allowed in the auth settings.
const confirmUrl = () => `${window.location.origin}/auth/confirm`;

/**
 * Emails the owner a 6-digit sign-in code (the primary way in). The same email carries a
 * secondary link, so the redirect stays set. New emails become new owner accounts.
 */
export async function requestOwnerSignInCode(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: confirmUrl() } });
  if (error) throw asApiError(error);
}

/** Signs in with the 6-digit code from the email, on whichever device the person is using. */
export async function verifyOwnerEmailCode(email: string, code: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error) throw asApiError(error);
}

/**
 * Uses the one-time link from the email. Called only after the person taps Continue, never on
 * page load. Returns true when an email change still waits for the other address to confirm.
 */
export async function confirmAuthTokenHash(tokenHash: string, type: ConfirmType): Promise<{ emailChangePending: boolean }> {
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
  if (error) throw asApiError(error);
  return { emailChangePending: emailChangePending(type, data) };
}

/** Thrown when a ?code= link is opened in a different browser from the one that asked for it. */
export class MissingVerifierError extends ApiError {}

/** Fallback for a default PKCE redirect. Works only in the browser that asked for the link. */
export async function confirmAuthPkceCode(code: string): Promise<void> {
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (!error) return;
  if (/code verifier/i.test(error.message) || error.name === 'AuthPKCECodeVerifierMissingError') {
    throw new MissingVerifierError({
      code: 'pkce_verifier_missing',
      message: 'Open this link in the same browser where you asked for it, or enter the 6-digit code from the email.',
      retryable: false,
      kind: 'validation',
    });
  }
  throw asApiError(error);
}

/** Starts an owner email change. Both the old and the new address must confirm before it switches. */
export async function requestOwnerEmailChange(newEmail: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ email: newEmail }, { emailRedirectTo: confirmUrl() });
  if (error) throw asApiError(error);
}
