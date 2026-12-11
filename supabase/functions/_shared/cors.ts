const allowedOrigins = new Set(
  (Deno.env.get("APP_WEB_ORIGINS") ?? "http://localhost:8081,http://127.0.0.1:8081")
    .split(",").map((origin) => origin.trim()).filter((origin) => origin && origin !== "*"),
);

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  return {
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  };
}

export function json(req: Request, status: number, body: unknown): Response {
  return Response.json(body, {
    status,
    headers: { ...cors(req), "Cache-Control": "no-store", "Pragma": "no-cache" },
  });
}

export function endpoint(handler: (req: Request, body: Record<string, unknown>) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
    if (req.method !== "POST") return json(req, 405, { code: "method_not_allowed" });
    const origin = req.headers.get("origin");
    if (origin && !allowedOrigins.has(origin)) return json(req, 403, { code: "invalid_request" });

    let body: Record<string, unknown>;
    try {
      const payload = await req.text();
      if (payload.length > 4096) return json(req, 400, { code: "invalid_request" });
      body = JSON.parse(payload);
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return json(req, 400, { code: "invalid_request" });
      }
    } catch {
      return json(req, 400, { code: "invalid_request" });
    }

    try {
      return await handler(req, body);
    } catch {
      // Never log Auth responses, invitation payloads, or credentials.
      return json(req, 503, { code: "temporarily_unavailable" });
    }
  };
}
