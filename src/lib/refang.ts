import type { Span } from "./types";

interface Replacement {
  /** Offsets in the refanged text. */
  refStart: number;
  refEnd: number;
  /** Offsets in the original text. */
  origStart: number;
  origEnd: number;
}

export interface RefangedText {
  text: string;
  replacements: Replacement[];
  /** cumDelta[i] = length delta of replacements[0..i-1]. */
  cumDelta: number[];
}

/**
 * Single-pass scanner for the defanging conventions listed in the brief.
 * A single regex plus one pass keeps the mapping from refanged offsets back
 * to the original text exact, which is what preserves "original text as it
 * appeared" and correct line numbers.
 */
const TOKEN_RE =
  /hxxps|hxxp|fxp|\[:\/\/\]|\[:\]|\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\)|\[@\]|\[at\]|\(at\)|\\\.|[ \t]+[.][ \t]+/gi;

const SIMPLE: Record<string, string> = {
  "hxxps": "https",
  "hxxp": "http",
  "fxp": "ftp",
  "[://]": "://",
  "[:]": ":",
  "[.]": ".",
  "(.)": ".",
  "{.}": ".",
  "[dot]": ".",
  "(dot)": ".",
  "[@]": "@",
  "[at]": "@",
  "(at)": "@",
  "\\.": ".",
};

function replacementFor(token: string): string {
  const lower = token.toLowerCase();
  const simple = SIMPLE[lower];
  if (simple !== undefined) return simple;
  // The only remaining alternative is a spaced dot: "evil . com" → "evil.com".
  return ".";
}

export function refang(input: string): RefangedText {
  const out: string[] = [];
  const replacements: Replacement[] = [];
  let outLen = 0;
  let cursor = 0;

  const pushPlain = (chunk: string) => {
    out.push(chunk);
    outLen += chunk.length;
  };

  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(input)) !== null) {
    const token = match[0];
    const start = match.index;
    const end = start + token.length;

    let replacement: string | null = replacementFor(token);
    if (replacement === "." && /^[ \t]/.test(token)) {
      // Only collapse spaced dots between lowercase hostname characters;
      // "end . Next" in prose must be left alone.
      const before = start > 0 ? input[start - 1] : "";
      const after = end < input.length ? input[end] : "";
      if (!/[a-z0-9-]/.test(before) || !/[a-z0-9]/.test(after)) replacement = null;
    }

    if (replacement === null) {
      pushPlain(input.slice(cursor, end));
      cursor = end;
      continue;
    }

    pushPlain(input.slice(cursor, start));
    replacements.push({
      refStart: outLen,
      refEnd: outLen + replacement.length,
      origStart: start,
      origEnd: end,
    });
    pushPlain(replacement);
    cursor = end;
  }
  pushPlain(input.slice(cursor));

  const cumDelta: number[] = [0];
  for (const r of replacements) {
    const delta =
      (r.origEnd - r.origStart) - (r.refEnd - r.refStart);
    cumDelta.push((cumDelta[cumDelta.length - 1]) + delta);
  }

  return { text: out.join(""), replacements, cumDelta };
}

/** Map a refanged offset to the original text, accounting for length changes. */
export function toOriginalOffset(refanged: RefangedText, index: number): number {
  const { replacements, cumDelta } = refanged;
  let lo = 0;
  let hi = replacements.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const rep = replacements[mid] as Replacement;
    if (rep.refEnd <= index) lo = mid + 1;
    else hi = mid;
  }
  return index + cumDelta[lo];
}

export function toOriginalSpan(refanged: RefangedText, span: Span): Span {
  return {
    start: toOriginalOffset(refanged, span.start),
    end: toOriginalOffset(refanged, span.end),
  };
}

/** Convenience helper for display and lookups. */
export function refangText(input: string): string {
  return refang(input).text;
}
