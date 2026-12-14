import { json } from "../_shared/cors.ts";
import { allowAttempt, invitationEndpoint, normalizeToken } from "../_shared/invitations.ts";
import { asService, mintHelperSession, sessionId, type Service } from "../_shared/supabase.ts";

type Refusal = { ok: false; reason: string };
type Enrollment = { ok: true; workspace_id: string; membership_id: string };
type Reconnect = Enrollment & { internal_email: string; user_id: string; operation_nonce: string };

function cleanText(input: unknown): string | null {
  if (typeof input !== "string" || /[\u0000\uD800-\uDFFF]/u.test(input)) return null;
  return input.trim().replace(/\s+/gu, " ");
}

function joinProfile(body: Record<string, unknown>) {
  const name = cleanText(body.display_name);
  if (!name || [...name].length > 80) return { error: "invalid_display_name" } as const;
  const job = cleanText(body.job_label);
  if ((body.job_label != null && job === null) || (job && [...job].length > 60)) {
    return { error: "invalid_job_label" } as const;
  }
  const phone = typeof body.contact_phone === "string" ? body.contact_phone.trim() : null;
  if ((body.contact_phone != null && phone === null) || (phone && !/^\+639[0-9]{9}$/.test(phone))) {
    return { error: "invalid_contact_phone" } as const;
  }
  return { name, job: job || null, phone: phone || null };
}

async function finishSession(
  req: Request, admin: Service, enrollment: Enrollment,
  userId: string, internalEmail: string, nonce: string, kind: "join" | "rebind",
) {
  const operation = { p_membership: enrollment.membership_id, p_nonce: nonce };
  let accessToken: string | undefined;
  let accepted = false;
  try {
    const session = await mintHelperSession(admin, userId, internalEmail);
    if (!session) return json(req, 503, { code: "session_issue_failed" });
    accessToken = session.access_token;
    const id = sessionId(accessToken);
    if (!id || !session.expires_at) return json(req, 503, { code: "session_issue_failed" });
    if (kind === "rebind") {
      const revoked = await admin.auth.admin.signOut(accessToken, "others");
      if (revoked.error) return json(req, 503, { code: "session_issue_failed" });
    }
    const finished = await admin.rpc("internal_finish_helper_operation", { ...operation, p_session: id });
    if (finished.error || finished.data !== true) return json(req, 503, { code: "session_issue_failed" });

    const response = json(req, 200, {
      ok: true, kind, workspace_id: enrollment.workspace_id, membership_id: enrollment.membership_id,
      session: { access_token: accessToken, refresh_token: session.refresh_token, expires_at: session.expires_at },
    });
    accepted = true;
    return response;
  } catch {
    return json(req, 503, { code: "session_issue_failed" });
  } finally {
    if (!accepted) {
      if (accessToken) await admin.auth.admin.signOut(accessToken, "local").catch(() => null);
      await admin.rpc("internal_finish_helper_operation", operation).then(undefined, () => null);
    }
  }
}

Deno.serve(invitationEndpoint(async (req, body, address) => {
  const admin = asService();
  const token = normalizeToken(body.token);
  if (!await allowAttempt(admin, "redeem_ip", address)
    || (token && !await allowAttempt(admin, "redeem_failed_token", token, false))) {
    return json(req, 429, { code: "too_many_attempts" });
  }
  const failed = async (status: number, reply: Refusal | { code: string }) =>
    token && !await allowAttempt(admin, "redeem_failed_token", token)
      ? json(req, 429, { code: "too_many_attempts" })
      : json(req, status, reply);
  if (!token) return failed(200, { ok: false, reason: "not_found" });

  const preview = await admin.rpc("internal_preview_invitation", { p_token: token });
  if (preview.error) return json(req, 503, { code: "temporarily_unavailable" });
  if (preview.data.status !== "valid") return failed(200, { ok: false, reason: preview.data.status });

  if (preview.data.kind === "rebind") {
    const redeemed = await admin.rpc("internal_redeem_rebind_invitation", { p_token: token });
    if (redeemed.error) return json(req, 503, { code: "temporarily_unavailable" });
    const rebind = redeemed.data as Reconnect | Refusal;
    if (!rebind.ok) return failed(200, rebind);
    return finishSession(req, admin, rebind, rebind.user_id, rebind.internal_email, rebind.operation_nonce, "rebind");
  }

  const profile = joinProfile(body);
  if (profile.error) return failed(400, { code: profile.error });

  const claim = await admin.rpc("internal_claim_join_invitation", { p_token: token });
  if (claim.error) return json(req, 503, { code: "temporarily_unavailable" });
  if (!claim.data.ok) return failed(200, { ok: false, reason: claim.data.reason });
  const reservation = { p_invitation_id: claim.data.invitation_id, p_claim_nonce: claim.data.claim_nonce };
  const internalEmail = `helper-${claim.data.claim_nonce}@internal.kasambahai.invalid`;
  const userId = crypto.randomUUID();
  let enrolled = false;
  try {
    const created = await admin.auth.admin.createUser({
      id: userId, email: internalEmail, email_confirm: true,
      app_metadata: { actor_type: "helper_qr" }, user_metadata: {},
    });
    // A lost response must not make a successful create look like it never happened.
    const user = created.data.user ?? (await admin.auth.admin.getUserById(userId)).data.user;
    if (!user || user.id !== userId || user.email !== internalEmail || user.app_metadata.actor_type !== "helper_qr") {
      return json(req, 503, { code: "temporarily_unavailable" });
    }

    const args = {
      ...reservation, p_user_id: userId, p_display_name: profile.name,
      p_job_label: profile.job, p_contact_phone: profile.phone,
    };
    let completed = await admin.rpc("internal_complete_join_invitation", args);
    if (completed.error?.code === "" || (completed.error && completed.status >= 500)) {
      completed = await admin.rpc("internal_complete_join_invitation", args);
    }
    if (completed.error) return json(req, 503, { code: "temporarily_unavailable" });
    const result = completed.data as Enrollment | Refusal;
    if (!result.ok) return await failed(200, result);

    enrolled = true;
    return await finishSession(req, admin, result, userId, internalEmail, reservation.p_claim_nonce, "join");
  } finally {
    if (!enrolled) {
      // Auth refuses to delete any user with an already-committed membership FK.
      await admin.auth.admin.deleteUser(userId).catch(() => null);
      await admin.rpc("internal_release_join_claim", reservation).then(undefined, () => null);
    }
  }
}));
