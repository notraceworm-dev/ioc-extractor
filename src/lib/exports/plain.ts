import { TYPE_LABELS } from "../types";
import { groupByType, type ExportRow } from "./common";

/** Plain list: one indicator per line, optionally grouped with `# Type` headers. */
export function buildPlainList(rows: readonly ExportRow[], group: boolean): string {
  if (!group) return rows.map((row) => row.value).join("\n");
  const sections = groupByType(rows).map(({ type, rows: groupRows }) => {
    const header = `# ${TYPE_LABELS[type]}`;
    return [header, ...groupRows.map((row) => row.value)].join("\n");
  });
  return sections.join("\n\n");
}
