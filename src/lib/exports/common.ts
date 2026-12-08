import { defangValue } from "../defang";
import { TYPE_LABELS, TYPE_ORDER, type Ioc, type IocType } from "../types";

export interface ExportRow {
  type: IocType;
  /** Type label, e.g. "SHA-256". */
  label: string;
  /** Display value: defanged or refanged according to the global switch. */
  value: string;
  count: number;
  firstLine: number;
  tags: string;
  context: string;
}

export function toExportRows(iocs: readonly Ioc[], defang: boolean): ExportRow[] {
  return iocs.map((ioc) => ({
    type: ioc.type,
    label: TYPE_LABELS[ioc.type],
    value: defang ? defangValue(ioc.type, ioc.value) : ioc.value,
    count: ioc.count,
    firstLine: ioc.firstLine,
    tags: ioc.tags.join("; "),
    context: ioc.context,
  }));
}

export function groupByType(rows: readonly ExportRow[]): Array<{ type: IocType; rows: ExportRow[] }> {
  const groups: Array<{ type: IocType; rows: ExportRow[] }> = [];
  for (const type of TYPE_ORDER) {
    const matching = rows.filter((row) => row.type === type);
    if (matching.length > 0) groups.push({ type, rows: matching });
  }
  return groups;
}
