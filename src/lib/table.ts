import { TYPE_LABELS, TYPE_ORDER, type Ioc, type IocType } from "./types";

export type SortKey = "type" | "value" | "tags" | "count" | "firstLine" | "context";

export interface SortState {
  key: SortKey;
  dir: "asc" | "desc";
}

const COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function compare(a: Ioc, b: Ioc, key: SortKey): number {
  switch (key) {
    case "type": {
      const order = TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type);
      return order !== 0 ? order : COLLATOR.compare(a.value, b.value);
    }
    case "value":
      return COLLATOR.compare(a.value, b.value);
    case "tags":
      return COLLATOR.compare(a.tags.join(" "), b.tags.join(" "));
    case "count":
      return a.count - b.count;
    case "firstLine":
      return a.firstLine - b.firstLine;
    case "context":
      return COLLATOR.compare(a.context, b.context);
    default:
      return 0;
  }
}

export function sortIocs(iocs: readonly Ioc[], sort: SortState): Ioc[] {
  const sorted = [...iocs].sort((a, b) => compare(a, b, sort.key));
  return sort.dir === "desc" ? sorted.reverse() : sorted;
}

export interface FilterQuery {
  type: IocType | null;
  query: string;
}

export function matchesSearch(ioc: Ioc, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (
    ioc.value.toLowerCase().includes(needle) ||
    ioc.original.toLowerCase().includes(needle) ||
    ioc.tags.join(" ").toLowerCase().includes(needle) ||
    ioc.context.toLowerCase().includes(needle) ||
    TYPE_LABELS[ioc.type].toLowerCase().includes(needle)
  );
}

export function filterIocs(iocs: readonly Ioc[], filter: FilterQuery): Ioc[] {
  return iocs.filter(
    (ioc) => (filter.type === null || ioc.type === filter.type) && matchesSearch(ioc, filter.query),
  );
}

export interface TypeCount {
  type: IocType;
  label: string;
  count: number;
}

export function countByType(iocs: readonly Ioc[]): TypeCount[] {
  const counts = new Map<IocType, number>();
  for (const ioc of iocs) counts.set(ioc.type, (counts.get(ioc.type) ?? 0) + 1);
  return TYPE_ORDER.filter((type) => counts.has(type)).map((type) => ({
    type,
    label: TYPE_LABELS[type],
    count: counts.get(type) ?? 0,
  }));
}
