import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const url = Deno.env.get("SUPABASE_URL")!;
const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY")!;
const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

const boundedFetch: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(12_000);
  return fetch(input, {
    ...init, signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });
};

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

export function sessionId(verifiedJwt: string): string | null {
  // Callers verify the JWT with Auth or receive it directly from Auth first.
  const encoded = verifiedJwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const id: unknown = JSON.parse(atob(encoded)).session_id;
  return isUuid(id) ? id : null;
}

export function asUser(authorization?: string, operationNonce?: string) {
  return createClient(url, publicKey, {
    auth,
    global: {
      fetch: boundedFetch,
      headers: {
        ...(authorization ? { Authorization: authorization } : {}),
        ...(operationNonce ? { "x-kasambahai-operation": operationNonce } : {}),
      },
    },
  });
}

export function asService() {
  return createClient(url, serviceKey, { auth, global: { fetch: boundedFetch } });
}

export type Service = ReturnType<typeof asService>;

export async function mintHelperSession(admin: Service, userId: string, internalEmail: string) {
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email: internalEmail });
  if (link.error || link.data.user.id !== userId || link.data.user.app_metadata.actor_type !== "helper_qr") return null;
  const verified = await asUser().auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: "email" });
  const session = verified.data.session;
  return verified.error || !session || session.user.id !== userId ? null : session;
}
