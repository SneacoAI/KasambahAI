import { isIP } from "node:net";
import type { Service } from "./supabase.ts";

export function normalizeToken(input: unknown): string | null {
  const token = typeof input === "string" ? input.trim().toLowerCase() : "";
  return /^[a-f0-9]{64}$/.test(token) ? token : null;
}

export function clientAddress(req: Request): string {
  const trust = Deno.env.get("INVITATION_TRUST_CF_CONNECTING_IP");
  const peer = req.headers.get("cf-connecting-ip")?.trim() ?? "";
  // CLI test runs use a loopback-bound gateway and send one fixed address.
  const localTest = trust === "local-test" && Deno.env.get("SUPABASE_URL") === "http://kong:8000"
    && peer === "127.0.0.1";
  const family = isIP(peer);
  // Enable general trust only behind verified ingress that overwrites this header on every route.
  if ((trust === "true" || localTest) && family && !peer.includes("%")) {
    let address = family === 6 ? new URL(`http://[${peer}]`).hostname.slice(1, -1) : peer;
    const mappedIPv4 = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(address);
    if (mappedIPv4) {
      const high = parseInt(mappedIPv4[1], 16);
      const low = parseInt(mappedIPv4[2], 16);
      address = [high >> 8, high & 255, low >> 8, low & 255].join(".");
    }
    // Pseudo IPv4 uses Class E. Cross-zone Worker requests share a fixed IPv6 address.
    const pseudoIPv4 = isIP(address) === 4 && Number(address.split(".", 1)[0]) >= 240;
    if (!pseudoIPv4 && address !== "2a06:98c0:3600::103" && address !== "::" && address !== "0.0.0.0") {
      return address;
    }
  }
  throw new Error("invitation_client_ip_unavailable");
}

type Bucket = "preview_ip" | "preview_failed_ip" | "redeem_ip" | "redeem_failed_token";

export async function allowAttempt(admin: Service, bucket: Bucket, subject: string, charge = true): Promise<boolean> {
  const result = await admin.rpc("internal_check_rate_limit", { p_bucket: bucket, p_subject: subject, p_charge: charge });
  if (result.error) throw new Error("invitation_rate_check_failed");
  return result.data === true;
}
