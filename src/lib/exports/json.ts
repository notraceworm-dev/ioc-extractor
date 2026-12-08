import type { ExportRow } from "./common";

export interface JsonIoc {
  type: string;
  value: string;
  count: number;
  first_line: number;
  tags: string;
  context: string;
}

export function buildJson(rows: readonly ExportRow[]): string {
  const objects: JsonIoc[] = rows.map((row) => ({
    type: row.type,
    value: row.value,
    count: row.count,
    first_line: row.firstLine,
    tags: row.tags,
    context: row.context,
  }));
  return JSON.stringify(objects, null, 2);
}
