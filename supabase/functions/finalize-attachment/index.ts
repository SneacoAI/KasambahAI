// Verify the stored bytes after checking the uploader's current membership.
import { endpoint, json } from "../_shared/cors.ts";
import { asService, asUser, isUuid, sessionId } from "../_shared/supabase.ts";

const BUCKET = "household-media";
const MAX_BYTES = 8 * 1024 * 1024;

/** Returns the image type proven by the file signature, or null. */
export function sniffImage(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && png.every((b, i) => bytes[i] === b)) return "image/png";
  const ascii = (from: number, text: string) =>
    bytes.length >= from + text.length && [...text].every((c, i) => bytes[from + i] === c.charCodeAt(0));
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  return null;
}

Deno.serve(endpoint(async (req, body) => {
  const authorization = req.headers.get("authorization") ?? "";
  if (!/^bearer \S+$/i.test(authorization)) return json(req, 401, { code: "not_signed_in" });
  const attachmentId = body.attachment_id;
  if (!isUuid(attachmentId)) return json(req, 400, { code: "invalid_request" });

  const client = asUser(authorization);
  const caller = await client.auth.getUser();
  if (caller.error || !caller.data.user) {
    if (["user_banned", "session_not_found"].includes(caller.error?.code ?? "")) {
      return json(req, 404, { code: "not_found" });
    }
    return json(req, 401, { code: "not_signed_in" });
  }
  const id = sessionId(authorization.slice(7));
  if (!id) return json(req, 401, { code: "not_signed_in" });

  // Use the caller's RLS, including the QR session check, before any service access.
  const visible = await client.from("attachments").select("id").eq("id", attachmentId).maybeSingle();
  if (visible.error) return json(req, 503, { code: "temporarily_unavailable" });
  if (!visible.data) return json(req, 404, { code: "not_found" });

  const admin = asService();
  const { data: att, error: attError } = await admin
    .from("attachments")
    .select("id, workspace_id, uploader_membership_id, uploader_user_id, object_path, declared_mime, status, reject_reason, expires_at")
    .eq("id", attachmentId)
    .eq("uploader_user_id", caller.data.user.id)
    .maybeSingle();
  if (attError) return json(req, 503, { code: "temporarily_unavailable" });
  if (!att) return json(req, 404, { code: "not_found" });
  const membership = await client.from("memberships").select("id")
    .eq("id", att.uploader_membership_id).eq("workspace_id", att.workspace_id)
    .eq("user_id", caller.data.user.id).eq("status", "active").maybeSingle();
  if (membership.error) return json(req, 503, { code: "temporarily_unavailable" });
  if (!membership.data) return json(req, 404, { code: "not_found" });

  if (att.status === "verified") return json(req, 200, { attachment_id: att.id, status: "verified" });
  const expired = Date.parse(att.expires_at) <= Date.now();
  const rejectExpired = async () => {
    const removed = await admin.storage.from(BUCKET).remove([att.object_path]);
    if (removed.error) return json(req, 503, { code: "temporarily_unavailable" });
    return json(req, 410, { code: "upload_expired", attachment_id: att.id, status: "rejected" });
  };
  if (att.status === "rejected") {
    if (att.reject_reason === "upload_expired") return await rejectExpired();
    return json(req, 422, { code: "photo_rejected", attachment_id: att.id, status: "rejected", reason: att.reject_reason });
  }

  const finalize = async (ok: boolean, mime: string | null, size: number, reason: string | null) => {
    const { data, error } = await admin.rpc("internal_finalize_attachment", {
      p_attachment: att.id, p_ok: ok, p_mime: mime, p_size: size, p_reason: reason, p_session: id,
    });
    if (error?.code === "PT404") return json(req, 404, { code: "not_found" });
    if (error) return json(req, 503, { code: "temporarily_unavailable" });
    if (data.status === "verified") return json(req, 200, data);
    if (data.reason === "upload_expired") return await rejectExpired();
    await admin.storage.from(BUCKET).remove([att.object_path]);
    const status = data.reason === "file_too_large" ? 413 : 415;
    return json(req, status, { code: data.reason, ...data });
  };

  if (expired) return await finalize(false, null, 0, "upload_expired");
  const { data: blob, error: downloadError } = await admin.storage.from(BUCKET).download(att.object_path);
  if (downloadError || !blob) {
    // Nothing was stored. Leave the intent pending so the same upload can be retried.
    return json(req, 422, { code: "upload_missing", attachment_id: att.id, status: "pending" });
  }
  if (blob.size === 0) return await finalize(false, null, 0, "empty_file");
  if (blob.size > MAX_BYTES) return await finalize(false, null, blob.size, "file_too_large");

  const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const sniffed = sniffImage(head);
  if (!sniffed) return await finalize(false, null, blob.size, "not_an_image");
  if (sniffed !== att.declared_mime) return await finalize(false, sniffed, blob.size, "type_mismatch");
  return await finalize(true, sniffed, blob.size, null);
}));
