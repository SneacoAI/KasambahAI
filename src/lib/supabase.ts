import 'react-native-url-polyfill/auto';
import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';

/**
 * The only Supabase client in the app. It holds the public URL and the publishable key,
 * nothing else. Every privileged rule lives in the database (RLS, command functions) and
 * in one server-side function; no service credential is ever bundled.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isConfigured = Boolean(url && publishableKey);
export const isLocalStack = /^https?:\/\/(127\.0\.0\.1|localhost|10\.|192\.168\.)/.test(url ?? '');

export const supabase = createClient(url ?? 'http://127.0.0.1:54321', publishableKey ?? 'missing-key', {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export const MEDIA_BUCKET = 'household-media';
