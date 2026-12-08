import type { RawMatch } from "./types";

const CVE_RE = /(?<![A-Za-z0-9])CVE-(\d{4})-(\d{4,})(?!\d)/gi;

export function isPlausibleCveYear(year: number, currentYear: number): boolean {
  return year >= 1999 && year <= currentYear + 1;
}

export function extractCves(text: string, currentYear = new Date().getFullYear()): RawMatch[] {
  const matches: RawMatch[] = [];
  CVE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = CVE_RE.exec(text)) !== null) {
    const year = Number(m[1]);
    if (!isPlausibleCveYear(year, currentYear)) continue;
    const value = m[0].toUpperCase();
    matches.push({ type: "cve", value, start: m.index, end: m.index + value.length });
  }
  return matches;
}
