import { createClient, type SupportedStorage } from '@supabase/supabase-js';

/**
 * The only Supabase client in the app. It holds the public URL and the publishable key,
 * nothing else. Every privileged rule lives in the database (RLS, command functions) and
 * in server-side functions; no service credential is ever bundled.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isConfigured = Boolean(url && publishableKey);
export const isLocalStack = /^https?:\/\/(127\.0\.0\.1|localhost|10\.|192\.168\.)/.test(url ?? '');

/** Local Mailpit inbox of the local Supabase stack, where sign-in emails land during testing. */
export const LOCAL_MAILPIT_URL = 'http://127.0.0.1:54324';

/**
 * This web app's own address, used for helper QR join links (EXPO_PUBLIC_APP_URL in a production build).
 * Sign-in email links use the browser's current origin instead, which must be an allowed redirect URL.
 */
export function appOrigin(): string {
  const configured = process.env.EXPO_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/+$/, '');
  return typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8081';
}

/** Browser storage that never throws (private windows, blocked site data). A missing value just means signed out. */
function guarded(get: () => Storage): SupportedStorage {
  return {
    getItem: (key) => {
      try {
        return get().getItem(key);
      } catch {
        return null;
      }
    },
    setItem: (key, value) => {
      try {
        get().setItem(key, value);
      } catch {
        // Not stored: the session lasts only while this tab is open.
      }
    },
    removeItem: (key) => {
      try {
        get().removeItem(key);
      } catch {
        // Nothing stored to remove.
      }
    },
  };
}

export const browserLocal = guarded(() => window.localStorage);
export const browserSession = guarded(() => window.sessionStorage);

export const supabase = createClient(url ?? 'http://127.0.0.1:54321', publishableKey ?? 'missing-key', {
  auth: {
    storage: browserLocal,
    flowType: 'pkce',
    autoRefreshToken: true,
    persistSession: true,
    // /auth/confirm reads and scrubs the URL itself and verifies only when the person taps Continue.
    detectSessionInUrl: false,
  },
});

export const MEDIA_BUCKET = 'household-media';
