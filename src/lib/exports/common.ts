import { defangValue } from "../defang";
import { TYPE_LABELS, TYPE_ORDER, type Ioc, type IocType } from "../types";

export interface ExportRow {
  type: IocType;
  /** Type label, e.g. "SHA-256". */
  label: string;
  /** Always the real, refanged value. Machine formats use this. */
  value: string;
  /** Human-shareable defanged form (hxxp://, [.], [@]). */
  valueDefanged: string;
  count: number;
  firstLine: number;
  tags: string;
  context: string;
}

export function toExportRows(iocs: readonly Ioc[]): ExportRow[] {
  return iocs.map((ioc) => ({
    type: ioc.type,
    label: TYPE_LABELS[ioc.type],
    value: ioc.value,
    valueDefanged: defangValue(ioc.type, ioc.value),
    count: ioc.count,
    firstLine: ioc.firstLine,
    tags: ioc.tags.join("; "),
    context: ioc.context,
  }));
}

/** Value for human-facing formats, which honour the Defang switch. */
export function displayValue(row: ExportRow, defang: boolean): string {
  return defang ? row.valueDefanged : row.value;
}

/** "2026-12-09 10:15 UTC" — used in hunting query headers. */
export function formatUtc(date: Date): string {
  const iso = date.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

const AMBIGUOUS_TAGS = ["Ambiguous (file-extension TLD)", "Possible file name"];

/** True for README.md / invoice.zip-style "domains" that are probably files. */
export function isAmbiguousDomainRow(row: ExportRow): boolean {
  return row.type === "domain" && AMBIGUOUS_TAGS.some((tag) => row.tags.includes(tag));
}

/**
 * Hunting and blocking formats exclude ambiguous file-extension "domains"
 * unless the analyst opts in; the table and human exports keep them.
 */
export function filterMachineExportRows(
  rows: readonly ExportRow[],
  includeAmbiguous: boolean,
): ExportRow[] {
  return includeAmbiguous ? [...rows] : rows.filter((row) => !isAmbiguousDomainRow(row));
}

export function groupByType(rows: readonly ExportRow[]): Array<{ type: IocType; rows: ExportRow[] }> {
  const groups: Array<{ type: IocType; rows: ExportRow[] }> = [];
  for (const type of TYPE_ORDER) {
    const matching = rows.filter((row) => row.type === type);
    if (matching.length > 0) groups.push({ type, rows: matching });
  }
  return groups;
}
