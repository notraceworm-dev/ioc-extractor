import type { RawMatch } from "./types";

// Base58 excludes 0 O I l to avoid look-alike characters.
const LEGACY_RE = /(?<![A-Za-z0-9])[13][1-9A-HJ-NP-Za-km-z]{25,34}(?![A-Za-z0-9])/g;
const BECH32_RE = /(?<![A-Za-z0-9])bc1[02-9ac-hj-np-z]{39,59}(?![A-Za-z0-9])/gi;

export function isValidBitcoinAddress(value: string): boolean {
  if (/^bc1/i.test(value)) {
    const lower = value.toLowerCase();
    // bech32 forbids mixed case; characters are restricted to the bech32 set.
    if (value !== lower && value !== value.toUpperCase()) return false;
    return /^bc1[02-9ac-hj-np-z]{39,59}$/.test(lower);
  }
  return /^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/.test(value);
}

export function extractBitcoinAddresses(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  const seen = new Set<number>();
  for (const re of [LEGACY_RE, BECH32_RE]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const value = m[0];
      if (!isValidBitcoinAddress(value)) continue;
      if (seen.has(m.index)) continue;
      seen.add(m.index);
      matches.push({ type: "bitcoin", value, start: m.index, end: m.index + value.length });
    }
  }
  return matches.sort((a, b) => a.start - b.start);
}
