// finalize-attachment: reads the bytes that were actually stored and marks the upload
// verified or rejected. This is the only place the service credential is used, and it
// never leaves the server. A declared content type is not trusted; the file signature is.
import { createClient } from "@supabase/supabase-js";

const BUCKET = "household-media";
const MAX_BYTES = 8 * 1024 * 1024;

const url = Deno.env.get("SUPABASE_URL")!;
const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY")!;
const allowedOrigins = (Deno.env.get("APP_WEB_ORIGINS") ?? "http://localhost:8081,http://127.0.0.1:8081")
  .split(",").map((o) => o.trim()).filter(Boolean);

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (allowedOrigins.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), "Content-Type": "application/json" },
  });
}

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, 405, { code: "method_not_allowed" });

  const authorization = req.headers.get("authorization") ?? "";
  if (!authorization.toLowerCase().startsWith("bearer ")) return json(req, 401, { code: "not_signed_in" });

  let attachmentId: unknown;
  try {
    attachmentId = (await req.json())?.attachment_id;
  } catch {
    return json(req, 400, { code: "invalid_request" });
  }
  if (typeof attachmentId !== "string" || !/^[0-9a-f-]{36}$/i.test(attachmentId)) {
    return json(req, 400, { code: "invalid_request" });
  }

  // Identify the caller from their own token. The service client below never acts on
  // anything the caller has not been shown to own.
  const asUser = createClient(url, publicKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await asUser.auth.getUser();
  if (userError || !userData.user) return json(req, 401, { code: "not_signed_in" });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: att, error: attError } = await admin
    .from("attachments")
    .select("id, uploader_user_id, object_path, declared_mime, status, reject_reason, expires_at")
    .eq("id", attachmentId)
    .maybeSingle();
  if (attError) return json(req, 503, { code: "temporarily_unavailable" });
  if (!att || att.uploader_user_id !== userData.user.id) return json(req, 404, { code: "not_found" });

  if (att.status === "verified") return json(req, 200, { attachment_id: att.id, status: "verified" });
  if (att.status === "rejected") {
    return json(req, 422, { code: "photo_rejected", attachment_id: att.id, status: "rejected", reason: att.reject_reason });
  }

  const finalize = async (ok: boolean, mime: string | null, size: number, reason: string | null) => {
    const { data, error } = await admin.rpc("internal_finalize_attachment", {
      p_attachment: att.id, p_ok: ok, p_mime: mime, p_size: size, p_reason: reason,
    });
    if (error) return json(req, 503, { code: "temporarily_unavailable" });
    if (ok) return json(req, 200, data);
    await admin.storage.from(BUCKET).remove([att.object_path]);
    return json(req, reason === "file_too_large" ? 413 : 415, { code: reason, ...data });
  };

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
});
