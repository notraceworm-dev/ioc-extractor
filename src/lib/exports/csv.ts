import { displayValue, type ExportRow } from "./common";

const BOM = "\uFEFF";
const EOL = "\r\n";

// OWASP CSV Injection: Excel/LibreOffice evaluate a cell that starts with one
// of these characters as a formula. Prefix text cells with a single quote.
const FORMULA_TRIGGERS = /^[=+\-@\t\r]/;

/** RFC 4180 style escaping plus formula-injection neutralisation. */
export function csvEscape(value: string | number): string {
  let text = String(value);
  if (typeof value === "string" && FORMULA_TRIGGERS.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function buildCsv(header: readonly string[], lines: ReadonlyArray<readonly (string | number)[]>): string {
  const rows = [header, ...lines].map((row) => row.map(csvEscape).join(","));
  return `${BOM}${rows.join(EOL)}${EOL}`;
}

/** General IOC CSV: human-shareable, so the Defang switch applies. */
export function buildIocCsv(rows: readonly ExportRow[], defang = false): string {
  return buildCsv(
    ["type", "value", "count", "first_line", "tags", "context"],
    rows.map((row) => [
      row.type,
      displayValue(row, defang),
      row.count,
      row.firstLine,
      row.tags,
      row.context,
    ]),
  );
}

/** Microsoft Sentinel watchlist indicator types (unsupported types become "Other"). */
export function sentinelIndicatorType(type: string): string {
  switch (type) {
    case "ipv4":
      return "IPv4";
    case "ipv6":
      return "IPv6";
    case "domain":
      return "DomainName";
    case "url":
      return "Url";
    case "md5":
      return "FileHash-MD5";
    case "sha1":
      return "FileHash-SHA1";
    case "sha256":
      return "FileHash-SHA256";
    case "sha512":
      return "FileHash-SHA512";
    default:
      return "Other";
  }
}

export function buildSentinelCsv(rows: readonly ExportRow[], now = new Date()): string {
  const firstSeen = now.toISOString().slice(0, 10);
  return buildCsv(
    ["IndicatorType", "Indicator", "Description", "FirstSeen"],
    rows.map((row) => [
      sentinelIndicatorType(row.type),
      row.value,
      `${row.label}${row.tags ? ` (${row.tags})` : ""} — ${row.context}`,
      firstSeen,
    ]),
  );
}

export function buildSplunkLookupCsv(rows: readonly ExportRow[]): string {
  return buildCsv(
    ["indicator", "type", "description"],
    rows.map((row) => [row.value, row.type, `${row.label}${row.tags ? ` (${row.tags})` : ""}`]),
  );
}
