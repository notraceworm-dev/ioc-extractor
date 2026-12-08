import { TYPE_LABELS } from "../types";
import { displayValue, groupByType, type ExportRow } from "./common";

/** Plain list: human-shareable, so the Defang switch applies. */
export function buildPlainList(rows: readonly ExportRow[], group: boolean, defang = false): string {
  if (!group) return rows.map((row) => displayValue(row, defang)).join("\n");
  const sections = groupByType(rows).map(({ type, rows: groupRows }) => {
    const header = `# ${TYPE_LABELS[type]}`;
    return [header, ...groupRows.map((row) => displayValue(row, defang))].join("\n");
  });
  return sections.join("\n\n");
}
