import type { RawMatch } from "./types";

// MITRE ATT&CK technique IDs: T1234 or T1234.001, never inside a longer ID.
const ATTACK_RE = /(?<![A-Za-z0-9])T\d{4}(?:\.\d{3})?(?![A-Za-z0-9])/g;

export function extractAttackTechniques(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  ATTACK_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ATTACK_RE.exec(text)) !== null) {
    const value = m[0];
    matches.push({ type: "attack", value, start: m.index, end: m.index + value.length });
  }
  return matches;
}
