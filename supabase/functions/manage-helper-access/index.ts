import { endpoint, json } from "../_shared/cors.ts";
import { asService, asUser, isUuid, mintHelperSession } from "../_shared/supabase.ts";

type ManagedHelper = {
  managed: true;
  user_id: string;
  internal_email: string;
  operation_nonce: string;
  revocation_pending: boolean;
  banned: boolean;
};
type Operation = ManagedHelper | { managed: false };

function statusError(req: Request, error: { code: string; message: string }) {
  const clientCodes = new Set([
    "not_signed_in", "email_not_verified", "owner_only", "owner_account_required",
    "not_found", "final_owner", "already_in_household", "invalid_request",
  ]);
  if (/^PT[45][0-9]{2}$/.test(error.code) && clientCodes.has(error.message)) {
    return json(req, Number(error.code.slice(2)), { code: error.message });
  }
  return json(req, 503, { code: "temporarily_unavailable" });
}

Deno.serve(endpoint(async (req, body) => {
  const authorization = req.headers.get("authorization") ?? "";
  if (!/^bearer \S+$/i.test(authorization)) return json(req, 401, { code: "not_signed_in" });
  const membership = body.membership_id;
  const active = body.active;
  if (!isUuid(membership) || typeof active !== "boolean") return json(req, 400, { code: "invalid_request" });

  const caller = await asUser(authorization).auth.getUser();
  if (caller.error || !caller.data.user) return json(req, 401, { code: "not_signed_in" });
  const admin = asService();
  const start = await admin.rpc("internal_begin_helper_operation", {
    p_actor: caller.data.user.id, p_membership: membership,
  });
  if (start.error) return statusError(req, start.error);
  const target = start.data as Operation;
  const owner = asUser(authorization, target.managed ? target.operation_nonce : undefined);
  const change = () => owner.rpc("set_member_status", { p_membership: membership, p_active: active });
  if (!target.managed) {
    const updated = await change();
    if (updated.error) return statusError(req, updated.error);
    return json(req, 200, { ...updated.data, sessions_revoked: false, reconnect_required: false });
  }

  let banned = target.banned;
  const operation = { p_membership: membership, p_nonce: target.operation_nonce };
  const unavailable = () => json(req, 503, { code: "temporarily_unavailable" });
  const ban = async (duration: string) =>
    !(await admin.auth.admin.updateUserById(target.user_id, { ban_duration: duration })).error;
  const revoke = async () => {
    const session = await mintHelperSession(admin, target.user_id, target.internal_email);
    if (!session) return false;
    return !(await admin.auth.admin.signOut(session.access_token, "global")).error;
  };
  const recordRevocation = async () => {
    const result = await admin.rpc("internal_record_helper_revocation", operation);
    return !result.error && result.data === true;
  };
  try {
    if (active) {
      if (banned && !await ban("none")) return unavailable();
      if (target.revocation_pending || banned) {
        if (!await revoke() || !await recordRevocation()) return unavailable();
      }
      const updated = await change();
      if (updated.error) return statusError(req, updated.error);
      return json(req, 200, { ...updated.data, sessions_revoked: false, reconnect_required: true });
    }

    // Membership revocation commits under the owner's JWT before any Auth call.
    const updated = await change();
    if (updated.error) return statusError(req, updated.error);
    if (!banned || target.revocation_pending) {
      if (banned && !await ban("none")) return unavailable();
      let revoked = false;
      try {
        revoked = await revoke();
      } finally {
        banned = await ban("876000h");
      }
      if (!banned || !revoked || !await recordRevocation()) return unavailable();
    }
    return json(req, 200, { ...updated.data, sessions_revoked: banned, reconnect_required: false });
  } finally {
    await admin.rpc("internal_finish_helper_operation", operation).then(undefined, () => null);
  }
}));
