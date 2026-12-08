import { ArrowDown, ArrowUp, Check, ChevronDown, Copy, ExternalLink, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { formatValue } from "../lib/defang";
import { lookupLinks } from "../lib/lookup";
import { splitContext } from "../lib/text";
import type { SortKey, SortState } from "../lib/table";
import { iocId, type Ioc } from "../lib/types";
import type { CopyState } from "../hooks/useCopy";

const COLUMNS: Array<{ key: SortKey | null; label: string }> = [
  { key: "type", label: "Type" },
  { key: "value", label: "Value" },
  { key: "tags", label: "Tags" },
  { key: "count", label: "Count" },
  { key: "firstLine", label: "Line" },
  { key: "context", label: "Context" },
];

interface ResultsTableProps {
  rows: Ioc[];
  selected: ReadonlySet<string>;
  sort: SortState;
  defang: boolean;
  copy: CopyState;
  onSort: (key: SortKey) => void;
  onToggleRow: (id: string) => void;
  onToggleAll: () => void;
  onSelectAll: () => void;
  onSelectNone: () => void;
  onInvert: () => void;
}

function tagClass(tag: string): string {
  if (tag.startsWith("Private/Reserved")) return "badge-warn";
  if (tag === "Possible file name") return "badge-info";
  if (tag.startsWith("Ambiguous")) return "badge-medium";
  return "badge-neutral";
}

function SortHeader({ column, sort, onSort }: { column: (typeof COLUMNS)[number]; sort: SortState; onSort: (key: SortKey) => void }) {
  if (!column.key) return <th scope="col">{column.label}</th>;
  const active = sort.key === column.key;
  const ariaSort = active ? (sort.dir === "asc" ? "ascending" : "descending") : "none";
  return (
    <th scope="col" aria-sort={ariaSort}>
      <button
        type="button"
        className="inline-flex items-center gap-1 hover:text-accent"
        onClick={() => onSort(column.key as SortKey)}
      >
        {column.label}
        {active ? (
          sort.dir === "asc" ? (
            <ArrowUp size={12} aria-hidden="true" />
          ) : (
            <ArrowDown size={12} aria-hidden="true" />
          )
        ) : null}
      </button>
    </th>
  );
}

function ContextCell({ ioc }: { ioc: Ioc }) {
  const parts = splitContext(ioc.context, ioc.original);
  const nodes: ReactNode[] = [];
  if (parts.match) {
    nodes.push(parts.before, <mark key="m">{parts.match}</mark>, parts.after);
  } else {
    nodes.push(ioc.context);
  }
  return (
    <span className="font-mono text-xs leading-relaxed text-muted" title={ioc.context}>
      {nodes}
    </span>
  );
}

function LookupMenu({ ioc }: { ioc: Ioc }) {
  const links = lookupLinks(ioc.type, ioc.value);
  if (links.length === 0) return <span className="text-xs text-faint">—</span>;
  return (
    <details className="lookup relative">
      <summary
        className="btn btn-ghost px-2 py-1 text-xs"
        aria-label={`External lookups for ${ioc.value}`}
      >
        Lookup
        <ChevronDown size={12} aria-hidden="true" />
      </summary>
      <ul className="lookup-menu text-sm">
        {links.map((link) => (
          <li key={link.label}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 rounded px-2 py-1 hover:bg-surface hover:no-underline"
            >
              {link.label}
              <ExternalLink size={11} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function ResultsTable({
  rows,
  selected,
  sort,
  defang,
  copy,
  onSort,
  onToggleRow,
  onToggleAll,
  onSelectAll,
  onSelectNone,
  onInvert,
}: ResultsTableProps) {
  const headerRef = useRef<HTMLInputElement>(null);
  const allSelected = rows.length > 0 && rows.every((row) => selected.has(iocId(row)));
  const someSelected = rows.some((row) => selected.has(iocId(row)));

  useEffect(() => {
    if (headerRef.current) headerRef.current.indeterminate = someSelected && !allSelected;
  }, [someSelected, allSelected]);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="flex gap-1">
          <button type="button" className="btn btn-ghost px-2 py-1 text-xs" onClick={onSelectAll}>
            Select all
          </button>
          <button type="button" className="btn btn-ghost px-2 py-1 text-xs" onClick={onSelectNone}>
            None
          </button>
          <button type="button" className="btn btn-ghost px-2 py-1 text-xs" onClick={onInvert}>
            Invert
          </button>
        </div>
        <span className="text-xs text-muted">
          {rows.filter((row) => selected.has(iocId(row))).length} of {rows.length} selected
        </span>
      </div>

      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th scope="col" className="w-8">
                <input
                  ref={headerRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleAll}
                  aria-label="Select all visible rows"
                  className="h-4 w-4 accent-[var(--color-accent)]"
                />
              </th>
              {COLUMNS.map((column) => (
                <SortHeader key={column.label} column={column} sort={sort} onSort={onSort} />
              ))}
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((ioc) => {
              const id = iocId(ioc);
              const isSelected = selected.has(id);
              return (
                <tr key={id} className={isSelected ? "row-selected" : undefined}>
                  <td>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleRow(id)}
                      aria-label={`Select ${ioc.type} ${ioc.value}`}
                      className="h-4 w-4 accent-[var(--color-accent)]"
                    />
                  </td>
                  <td>
                    <span className="badge badge-info">{ioc.type.toUpperCase()}</span>
                  </td>
                  <td>
                    <span className="font-mono text-xs break-all">{formatValue(ioc, defang)}</span>
                  </td>
                  <td>
                    <span className="flex flex-wrap gap-1">
                      {ioc.tags.length === 0 ? <span className="text-xs text-faint">—</span> : null}
                      {ioc.tags.map((tag) => (
                        <span key={tag} className={`badge ${tagClass(tag)}`}>
                          {tag}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td className="text-xs">{ioc.count}</td>
                  <td className="text-xs">{ioc.firstLine}</td>
                  <td>
                    <ContextCell ioc={ioc} />
                  </td>
                  <td>
                    <div className="flex items-start gap-1">
                      <button
                        type="button"
                        className="btn btn-ghost px-2 py-1 text-xs"
                        onClick={() => void copy.copy(formatValue(ioc, defang), id)}
                        aria-label={`Copy ${ioc.value}`}
                      >
                        {copy.copied === id ? (
                          <>
                            <Check size={12} aria-hidden="true" />
                            Copied
                          </>
                        ) : copy.failed === id ? (
                          <>
                            <X size={12} aria-hidden="true" />
                            Failed
                          </>
                        ) : (
                          <>
                            <Copy size={12} aria-hidden="true" />
                            Copy
                          </>
                        )}
                      </button>
                      <LookupMenu ioc={ioc} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
