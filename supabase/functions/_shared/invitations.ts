import { timingSafeEqual } from "node:crypto";
import { endpoint, json } from "./cors.ts";
import { canonicalClientIp, isProxySecret, PROXY_IP_HEADER, PROXY_SECRET_ENV, PROXY_SECRET_HEADER } from "./invitation-ingress.ts";
import type { Service } from "./supabase.ts";

export function normalizeToken(input: unknown): string | null {
  const token = typeof input === "string" ? input.trim().toLowerCase() : "";
  return /^[a-f0-9]{64}$/.test(token) ? token : null;
}

const encoder = new TextEncoder();

export function invitationEndpoint(
  handler: (req: Request, body: Record<string, unknown>, address: string) => Promise<Response>,
) {
  // Preserve the loopback-only Supabase CLI fixture and its normal method/body checks.
  const localEndpoint = endpoint(async (req, body) => {
    if (Deno.env.get("INVITATION_TRUST_CF_CONNECTING_IP") === "local-test"
      && req.headers.get("cf-connecting-ip") === "127.0.0.1") {
      return handler(req, body, "127.0.0.1");
    }
    return json(req, 503, { code: "temporarily_unavailable" });
  });

  return async (req: Request) => {
    if (Deno.env.get("SUPABASE_URL") === "http://kong:8000") return localEndpoint(req);

    const expected = Deno.env.get(PROXY_SECRET_ENV);
    const supplied = req.headers.get(PROXY_SECRET_HEADER);
    if (!isProxySecret(expected) || !isProxySecret(supplied)
      || !timingSafeEqual(encoder.encode(expected), encoder.encode(supplied))) {
      return json(req, 403, { code: "invalid_request" });
    }
    const address = canonicalClientIp(req.headers.get(PROXY_IP_HEADER));
    if (!address) return json(req, 503, { code: "temporarily_unavailable" });
    return endpoint((request, body) => handler(request, body, address))(req);
  };
}

type Bucket = "preview_ip" | "preview_failed_ip" | "redeem_ip" | "redeem_failed_token";

export async function allowAttempt(admin: Service, bucket: Bucket, subject: string, charge = true): Promise<boolean> {
  const result = await admin.rpc("internal_check_rate_limit", { p_bucket: bucket, p_subject: subject, p_charge: charge });
  if (result.error) throw new Error("invitation_rate_check_failed");
  return result.data === true;
}
