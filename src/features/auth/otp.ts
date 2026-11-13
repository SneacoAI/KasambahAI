import { asApiError } from '@/lib/api';
import { supabase } from '@/lib/supabase';

/**
 * The number a code was just sent to. Kept in memory only, never in a URL or on disk:
 * it is needed for one screen, and the verified phone on the session replaces it.
 */
let pendingPhone: string | null = null;

export const getPendingPhone = () => pendingPhone;
export const clearPendingPhone = () => {
  pendingPhone = null;
};

/** Asks the auth server to text a code. Resolves only when the server accepted the request. */
export async function requestCode(e164: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({ phone: e164 });
  if (error) throw asApiError(error);
  pendingPhone = e164;
}

/** Checks the code. On success the session listener takes over and the app re-routes. */
export async function confirmCode(e164: string, code: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ phone: e164, token: code, type: 'sms' });
  if (error) throw asApiError(error);
  pendingPhone = null;
}
