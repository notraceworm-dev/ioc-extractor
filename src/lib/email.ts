import { isValidDomain, overlapsSorted, sortSpans } from "./domain";
import type { RawMatch, Span } from "./types";

const EMAIL_RE =
  /(?<![A-Za-z0-9._%+-])([A-Za-z0-9](?:[A-Za-z0-9._%+-]{0,62}[A-Za-z0-9])?)@((?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)(?![A-Za-z0-9-])/g;

export interface EmailMatch extends RawMatch {
  domain: string;
  domainStart: number;
  domainEnd: number;
}

export interface EmailExtraction {
  matches: EmailMatch[];
  domainRefs: Span[];
}

export function isValidEmail(value: string): boolean {
  const at = value.lastIndexOf("@");
  if (at <= 0 || at === value.length - 1) return false;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (local.length > 64 || local.startsWith(".") || local.endsWith(".")) return false;
  if (local.includes("..")) return false;
  if (!/^[A-Za-z0-9!#$%&'*+/=?^_`{|}~.-]+$/.test(local)) return false;
  return isValidDomain(domain);
}

export function extractEmails(text: string, skip: readonly Span[] = []): EmailExtraction {
  const matches: EmailMatch[] = [];
  const domainRefs: Span[] = [];
  const sortedSkip = sortSpans(skip);
  EMAIL_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = EMAIL_RE.exec(text)) !== null) {
    const raw = m[0];
    const start = m.index;
    const end = start + raw.length;
    if (sortedSkip.length > 0 && overlapsSorted({ start, end }, sortedSkip)) continue;
    if (!isValidEmail(raw)) continue;
    const at = raw.lastIndexOf("@");
    const local = raw.slice(0, at);
    const domain = raw.slice(at + 1).toLowerCase();
    const value = `${local}@${domain}`;
    matches.push({
      type: "email",
      value,
      start,
      end,
      domain,
      domainStart: start + at + 1,
      domainEnd: end,
    });
    domainRefs.push({ start: start + at + 1, end });
  }
  return { matches, domainRefs };
}
