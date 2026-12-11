import { endpoint, json } from "../_shared/cors.ts";
import { allowAttempt, clientAddress, normalizeToken } from "../_shared/invitations.ts";
import { asService } from "../_shared/supabase.ts";

Deno.serve(endpoint(async (req, body) => {
  const admin = asService();
  const address = clientAddress(req);
  if (!await allowAttempt(admin, "preview_ip", address) || !await allowAttempt(admin, "preview_failed_ip", address, false)) {
    return json(req, 429, { code: "too_many_attempts" });
  }
  const token = normalizeToken(body.token);
  const preview = token
    ? await admin.rpc("internal_preview_invitation", { p_token: token })
    : { error: null, data: { status: "not_found", kind: null, household_name: null, expires_at: null } };
  if (preview.error) return json(req, 503, { code: "temporarily_unavailable" });
  if (preview.data.status === "not_found" && !await allowAttempt(admin, "preview_failed_ip", address)) {
    return json(req, 429, { code: "too_many_attempts" });
  }
  return json(req, 200, preview.data);
}));
