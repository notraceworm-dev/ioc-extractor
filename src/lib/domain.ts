import { TLD_SET } from "../data/tlds";
import type { RawMatch, Span } from "./types";

/**
 * Extensions that are also real TLDs. A two-label token such as "README.md" or
 * "invoice.zip" is therefore ambiguous: it may be a file name or a domain.
 */
export const COLLISION_EXTENSIONS: ReadonlySet<string> = new Set([
  "zip",
  "mov",
  "py",
  "sh",
  "rs",
  "pl",
  "md",
  "ps",
  "cs",
  "app",
  "pub",
  "doc",
  "one",
]);

export const FILE_WORD_BEFORE =
  /\b(?:file|files|attachment|attachments|named|dropped|payload|document|archive|downloaded|download)\s*[:=-]?\s*["'`(]?\s*$/i;
export const FILE_WORD_AFTER =
  /^\s*["'`)]?\s*(?:file\s+)?(?:was\s+|is\s+|were\s+|has\s+been\s+)?(?:executed|opened|downloaded|run|launched|dropped|renamed)\b/i;

const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function hasKnownTld(value: string): boolean {
  const tld = value.toLowerCase().split(".").pop() ?? "";
  return TLD_SET.has(tld);
}

export function isValidDomain(value: string): boolean {
  const domain = value.toLowerCase().replace(/\.$/, "");
  if (domain.length === 0 || domain.length > 253) return false;
  const labels = domain.split(".");
  if (labels.length < 2) return false;
  if (!labels.every((label) => LABEL.test(label))) return false;
  const tld = labels[labels.length - 1];
  return TLD_SET.has(tld);
}

/** File-or-domain ambiguity for collision TLDs. */
export function fileTagForDomain(
  domain: string,
  before: string,
  after: string,
): "file" | "ambiguous" | null {
  const labels = domain.split(".");
  const tld = labels[labels.length - 1];
  if (!COLLISION_EXTENSIONS.has(tld)) return null;
  if (labels.length !== 2) return null; // a subdomain means it is not a bare file name
  if (FILE_WORD_BEFORE.test(before) || FILE_WORD_AFTER.test(after)) return "file";
  return "ambiguous";
}

const DOMAIN_RE =
  /(?<![/\\A-Za-z0-9_.-])([A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+)(?![A-Za-z0-9_-])/g;

export function sortSpans(spans: readonly Span[]): Span[] {
  return [...spans].sort((a, b) => a.start - b.start);
}

/**
 * Overlap test for a span list sorted by start. Binary search keeps extraction
 * linear on multi-megabyte logs with tens of thousands of URL spans.
 */
export function overlapsSorted(span: Span, sortedSpans: readonly Span[]): boolean {
  let lo = 0;
  let hi = sortedSpans.length - 1;
  let candidate = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (sortedSpans[mid].start < span.end) {
      candidate = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return candidate >= 0 && sortedSpans[candidate].end > span.start;
}

export function overlapsAny(span: Span, spans: readonly Span[]): boolean {
  return overlapsSorted(span, sortSpans(spans));
}

export interface DomainExtractOptions {
  skip?: readonly Span[];
}

export function extractDomains(text: string, options: DomainExtractOptions = {}): RawMatch[] {
  const skip = sortSpans(options.skip ?? []);
  const matches: RawMatch[] = [];
  DOMAIN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = DOMAIN_RE.exec(text)) !== null) {
    const raw = m[1];
    const start = m.index;
    const end = start + raw.length;
    if (skip.length > 0 && overlapsSorted({ start, end }, skip)) continue;
    const value = raw.toLowerCase();
    if (!isValidDomain(value)) continue;
    const before = text.slice(Math.max(0, start - 60), start);
    const after = text.slice(end, Math.min(text.length, end + 40));
    const fileTag = fileTagForDomain(value, before, after);
    const tags: string[] = [];
    if (fileTag === "file") tags.push("Possible file name");
    if (fileTag === "ambiguous") tags.push("Ambiguous (file-extension TLD)");
    matches.push({ type: "domain", value, start, end, tags });
  }
  return matches;
}
