/** Build a sorted list of line-start offsets (0-based). */
export function buildLineStarts(text: string): number[] {
  const starts: number[] = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return starts;
}

/** 1-based line number containing the given offset. */
export function lineNumberAt(lineStarts: readonly number[], offset: number): number {
  let lo = 0;
  let hi = lineStarts.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((lineStarts[mid] ?? 0) <= offset) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(1, lo);
}

export const CONTEXT_WIDTH = 120;

/**
 * A short single-line snippet around the first occurrence. Line breaks are
 * replaced with spaces so the snippet stays readable in a table cell; the IOC
 * itself is never altered, so the UI can still locate and highlight it.
 */
export function makeContext(text: string, start: number, end: number, width = CONTEXT_WIDTH): string {
  const spanLength = Math.max(1, end - start);
  const pad = Math.max(0, Math.floor((width - spanLength) / 2));
  let from = Math.max(0, start - pad);
  let to = Math.min(text.length, start + spanLength + pad);
  if (to - from > width) to = from + width;
  to = Math.max(to, Math.min(text.length, end));
  if (to - from < width) from = Math.max(0, to - width);

  let snippet = text.slice(from, to).replace(/\r\n/g, " ").replace(/[\r\n]/g, " ");
  if (from > 0) snippet = `…${snippet}`;
  if (to < text.length) snippet = `${snippet}…`;
  return snippet;
}

export interface ContextParts {
  before: string;
  match: string;
  after: string;
}

/** Split a context snippet into text before/around/after the indicator. */
export function splitContext(context: string, needle: string): ContextParts {
  if (!needle) return { before: context, match: "", after: "" };
  const index = context.indexOf(needle);
  if (index === -1) return { before: context, match: "", after: "" };
  return {
    before: context.slice(0, index),
    match: needle,
    after: context.slice(index + needle.length),
  };
}
