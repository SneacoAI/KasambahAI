import {
  canonicalClientIp, isProxySecret, PROXY_IP_HEADER, PROXY_SECRET_ENV, PROXY_SECRET_HEADER,
} from '../../supabase/functions/_shared/invitation-ingress';

const SUPABASE_FUNCTIONS_URL = 'https://thgzhsxsicjttmkdguzw.supabase.co/functions/v1';
const MAX_BODY_BYTES = 4096;
const JSON_TYPE = 'application/json';
const redeemFields = new Set(['display_name', 'job_label', 'contact_phone']);
const responseHeaders = { 'Content-Type': JSON_TYPE, 'Cache-Control': 'no-store', 'Pragma': 'no-cache' };

function errorResponse(status: number, code: string) {
  return Response.json({ code }, {
    status,
    headers: status === 405 ? { ...responseHeaders, Allow: 'POST' } : responseHeaders,
  });
}

function contentType(headers: Headers) {
  return headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
}

async function readBody(request: Request, preview: boolean) {
  const invalid = errorResponse(400, 'invalid_request');
  if (!request.body) return invalid;
  const reader = request.body.getReader();
  const bytes = new Uint8Array(MAX_BODY_BYTES);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.byteLength > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => undefined);
        return errorResponse(413, 'invalid_request');
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
    const body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)));
    if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.token !== 'string') return invalid;

    for (const [key, value] of Object.entries(body)) {
      if (key === 'token') continue;
      if (preview || !redeemFields.has(key) || (value !== null && typeof value !== 'string')) return invalid;
    }
    // Malformed token strings still reach Postgres rate limiting via the Edge Functions.
    return JSON.stringify(body);
  } catch {
    return invalid;
  } finally {
    reader.releaseLock();
  }
}

export default {
  async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    const preview = path === '/api/invitations/preview';
    if (!preview && path !== '/api/invitations/redeem') return errorResponse(404, 'invalid_request');
    if (request.method !== 'POST') return errorResponse(405, 'method_not_allowed');
    if (contentType(request.headers) !== JSON_TYPE) return errorResponse(415, 'invalid_request');
    if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) return errorResponse(413, 'invalid_request');

    const secret = process.env[PROXY_SECRET_ENV];
    // Vercel supplies this header at ingress. Other forwarding headers are caller-controlled.
    const address = canonicalClientIp(request.headers.get('x-vercel-forwarded-for'));
    if (!isProxySecret(secret) || !address) return errorResponse(503, 'temporarily_unavailable');

    const body = await readBody(request, preview);
    if (body instanceof Response) return body;

    const target = `${SUPABASE_FUNCTIONS_URL}/${preview ? 'preview-invitation' : 'redeem-invitation'}`;
    try {
      const response = await fetch(target, {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': JSON_TYPE, [PROXY_SECRET_HEADER]: secret, [PROXY_IP_HEADER]: address },
        body,
      });
      if ([200, 400, 429, 503].includes(response.status) && contentType(response.headers) === JSON_TYPE) {
        return new Response(response.body, { status: response.status, headers: responseHeaders });
      }
    } catch {
      // Keep invitation payloads, credentials and upstream errors out of logs.
    }
    return errorResponse(503, 'temporarily_unavailable');
  },
};
