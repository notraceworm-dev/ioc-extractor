import type { RawMatch } from "./types";

const HEX_GROUP = /^[0-9a-f]{1,4}$/;

/** Expand an IPv6 address to eight 16-bit groups, or null when invalid. */
export function expandIpv6(value: string): number[] | null {
  const addr = value.trim().toLowerCase();
  if (!addr.includes(":") || addr.length > 45) return null;
  if (addr.includes(".")) return null; // embedded IPv4 (e.g. ::ffff:1.2.3.4) not supported
  const doubleColons = addr.split("::").length - 1;
  if (doubleColons > 1) return null;

  const toGroups = (part: string): string[] => (part === "" ? [] : part.split(":"));
  let groups: string[];
  if (doubleColons === 1) {
    const [leftRaw, rightRaw] = addr.split("::") as [string, string];
    const left = toGroups(leftRaw);
    const right = toGroups(rightRaw);
    if (left.length + right.length > 7) return null;
    const missing = 8 - left.length - right.length;
    groups = [...left, ...Array<string>(missing).fill("0"), ...right];
  } else {
    groups = addr.split(":");
    if (groups.length !== 8) return null;
  }
  if (!groups.every((g) => HEX_GROUP.test(g))) return null;
  return groups.map((g) => parseInt(g, 16));
}

export function isValidIpv6(value: string): boolean {
  return expandIpv6(value) !== null;
}

export function classifyIpv6(value: string): string | undefined {
  const groups = expandIpv6(value);
  if (!groups) return undefined;
  const first = groups[0] ?? 0;
  const second = groups[1] ?? 0;
  if (groups.every((g) => g === 0)) return "Unspecified (::)";
  if (groups.slice(0, 7).every((g) => g === 0) && (groups[7] ?? 0) === 1) return "Loopback (::1)";
  if ((first & 0xffc0) === 0xfe80) return "Link-local (fe80::/10)";
  if ((first & 0xfe00) === 0xfc00) return "Unique local (fc00::/7)";
  if (first === 0x2001 && second === 0x0db8) return "Documentation (2001:db8::/32)";
  if ((first & 0xff00) === 0xff00) return "Multicast (ff00::/8)";
  return undefined;
}

// A candidate run of hex digits and colons that contains at least one colon.
const IPV6_CANDIDATE_RE = /(?<![0-9A-Za-z:])(?=[0-9A-Fa-f:]*:)[0-9A-Fa-f:]{2,45}(?![0-9A-Za-z:])/g;

export function extractIpv6(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  IPV6_CANDIDATE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = IPV6_CANDIDATE_RE.exec(text)) !== null) {
    const value = m[0].toLowerCase();
    // Timestamps ("12:30:45"), MACs (6 groups) and bare colon pairs fail the
    // group-count rules and are rejected here.
    if (!isValidIpv6(value)) continue;
    matches.push({
      type: "ipv6",
      value,
      start: m.index,
      end: m.index + value.length,
      reserved: classifyIpv6(value),
    });
  }
  return matches;
}
