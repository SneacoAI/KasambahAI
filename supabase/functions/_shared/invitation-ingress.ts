import { isIP } from "node:net";

export const PROXY_SECRET_ENV = "INVITATION_PROXY_SECRET";
export const PROXY_SECRET_HEADER = "x-invitation-proxy-secret";
export const PROXY_IP_HEADER = "x-invitation-client-ip";

/** The operator generates 32 random bytes and encodes them as lowercase hex. */
export function isProxySecret(value: string | undefined | null): value is string {
  return typeof value === "string" && value.length === 64 && /^[a-f0-9]+$/.test(value);
}

export function canonicalClientIp(value: string | null): string | null {
  const peer = value?.trim() ?? "";
  const family = isIP(peer);
  if (!family || peer.includes("%")) return null;

  let address = family === 6 ? new URL(`http://[${peer}]`).hostname.slice(1, -1) : peer;
  const mappedIPv4 = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(address);
  if (mappedIPv4) {
    const high = parseInt(mappedIPv4[1], 16);
    const low = parseInt(mappedIPv4[2], 16);
    address = [high >> 8, high & 255, low >> 8, low & 255].join(".");
  }
  // Keep the exclusion rules for unspecified addresses, pseudo-IPv4 and the shared Worker address.
  const pseudoIPv4 = isIP(address) === 4 && Number(address.split(".", 1)[0]) >= 240;
  return pseudoIPv4 || address === "2a06:98c0:3600::103" || address === "::" || address === "0.0.0.0"
    ? null : address;
}
