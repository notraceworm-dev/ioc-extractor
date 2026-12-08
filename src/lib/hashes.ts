import type { IocType, RawMatch } from "./types";

export const HASH_LENGTHS: Record<number, IocType> = {
  32: "md5",
  40: "sha1",
  64: "sha256",
  128: "sha512",
};

const HASH_RUN_RE = /(?<![0-9A-Fa-f])[0-9A-Fa-f]{32,128}(?![0-9A-Fa-f])/g;
const GUID_RE =
  /(?<![0-9A-Fa-f-])[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}(?![0-9A-Fa-f-])/g;
const GUID_WORD_RE = /\b(?:guid|uuid)\b\s*[:=]?\s*["'`]?\s*$/i;

export function hashTypeForLength(length: number): IocType | null {
  return HASH_LENGTHS[length] ?? null;
}

function isSingleCharacter(value: string): boolean {
  return value.split("").every((ch) => ch === value[0]);
}

export function extractHashes(text: string): RawMatch[] {
  // The undashed form of any GUID that appears in dashed form must not be
  // reported as an MD5 (the brief calls this out explicitly).
  const guidForms = new Set<string>();
  GUID_RE.lastIndex = 0;
  let g: RegExpExecArray | null;
  while ((g = GUID_RE.exec(text)) !== null) {
    guidForms.add(g[0].replace(/-/g, "").toLowerCase());
  }

  const matches: RawMatch[] = [];
  HASH_RUN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = HASH_RUN_RE.exec(text)) !== null) {
    const raw = m[0];
    const type = hashTypeForLength(raw.length);
    if (!type) continue;
    if (isSingleCharacter(raw)) continue;
    const value = raw.toLowerCase();
    if (guidForms.has(value)) continue;
    const before = text.slice(Math.max(0, m.index - 48), m.index);
    if (GUID_WORD_RE.test(before)) continue;
    matches.push({ type, value, start: m.index, end: m.index + raw.length });
  }
  return matches;
}
