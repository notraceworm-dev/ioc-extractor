import type { RawMatch } from "./types";

const IPV4_RE = /(?<![\d.])(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{1,5}))?(?!\d)(?!\.\d)/g;

/** Strict octet check: 0-255 and no leading zeros beyond "0". */
export function isValidIpv4(value: string): boolean {
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    if (part.length > 1 && part.startsWith("0")) return false;
    return Number(part) <= 255;
  });
}

export function ipv4ToNumber(value: string): number {
  const [a, b, c, d] = value.split(".").map(Number);
  return ((a << 24) >>> 0) + (b << 16) + (c << 8) + d;
}

/** Returns a Private/Reserved reason, or undefined for public addresses. */
export function classifyIpv4(value: string): string | undefined {
  if (!isValidIpv4(value)) return undefined;
  const [a, b, c] = value.split(".").map(Number);
  if (value === "255.255.255.255") return "Broadcast";
  if (a === 0) return "Reserved (0.0.0.0/8)";
  if (a === 10) return "RFC 1918 private";
  if (a === 100 && b >= 64 && b <= 127) return "CGNAT (100.64.0.0/10)";
  if (a === 127) return "Loopback (127.0.0.0/8)";
  if (a === 169 && b === 254) return "Link-local (169.254.0.0/16)";
  if (a === 172 && b >= 16 && b <= 31) return "RFC 1918 private";
  if (a === 192 && b === 0 && c === 2) return "Documentation (192.0.2.0/24)";
  if (a === 192 && b === 0 && c === 0) return "IETF protocol assignments (192.0.0.0/24)";
  if (a === 192 && b === 168) return "RFC 1918 private";
  if (a === 198 && (b === 18 || b === 19)) return "Benchmarking (198.18.0.0/15)";
  if (a === 198 && b === 51 && c === 100) return "Documentation (198.51.100.0/24)";
  if (a === 203 && b === 0 && c === 113) return "Documentation (203.0.113.0/24)";
  if (a >= 224 && a <= 239) return "Multicast (224.0.0.0/4)";
  if (a >= 240) return "Reserved (240.0.0.0/4)";
  return undefined;
}

export function extractIpv4(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  IPV4_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = IPV4_RE.exec(text)) !== null) {
    const value = m[1];
    if (!isValidIpv4(value)) continue;
    const portText = m[2];
    let port: number | undefined;
    if (portText) {
      const parsed = Number(portText);
      if (parsed >= 1 && parsed <= 65535) port = parsed;
    }
    matches.push({
      type: "ipv4",
      value,
      start: m.index,
      end: m.index + value.length,
      reserved: classifyIpv4(value),
      port,
    });
  }
  return matches;
}
