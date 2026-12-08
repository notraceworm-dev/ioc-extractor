import { Filter } from "lucide-react";
import type { IocType } from "../lib/types";
import type { TypeCount } from "../lib/table";

interface SummaryBarProps {
  counts: TypeCount[];
  total: number;
  activeType: IocType | null;
  onSelectType: (type: IocType | null) => void;
  hiddenBenign: number;
  hiddenPrivate: number;
  onRevealBenign: () => void;
  onRevealPrivate: () => void;
  revealedBenign: boolean;
  revealedPrivate: boolean;
}

export function SummaryBar({
  counts,
  total,
  activeType,
  onSelectType,
  hiddenBenign,
  hiddenPrivate,
  onRevealBenign,
  onRevealPrivate,
  revealedBenign,
  revealedPrivate,
}: SummaryBarProps) {
  return (
    <div className="mb-3">
      <div className="flex flex-wrap items-center gap-2" aria-label="Indicator counts by type">
        <span className="mr-1 inline-flex items-center gap-1 text-xs text-muted">
          <Filter size={12} aria-hidden="true" />
          {total} visible
        </span>
        <button
          type="button"
          className={`badge ${activeType === null ? "badge-info" : "badge-neutral"}`}
          aria-pressed={activeType === null}
          onClick={() => onSelectType(null)}
        >
          All types
        </button>
        {counts.map((entry) => (
          <button
            key={entry.type}
            type="button"
            className={`badge ${activeType === entry.type ? "badge-info" : "badge-neutral"}`}
            aria-pressed={activeType === entry.type}
            onClick={() => onSelectType(activeType === entry.type ? null : entry.type)}
          >
            {entry.label} {entry.count}
          </button>
        ))}
      </div>

      {hiddenBenign > 0 || hiddenPrivate > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>Filtered out:</span>
          {hiddenBenign > 0 ? (
            <span className="inline-flex items-center gap-1">
              <span className="badge badge-ok">{hiddenBenign} hidden — known benign</span>
              <button type="button" className="btn btn-ghost px-2 py-0.5 text-xs" onClick={onRevealBenign}>
                {revealedBenign ? "Hide again" : "Reveal"}
              </button>
            </span>
          ) : null}
          {hiddenPrivate > 0 ? (
            <span className="inline-flex items-center gap-1">
              <span className="badge badge-warn">{hiddenPrivate} hidden — private / reserved</span>
              <button type="button" className="btn btn-ghost px-2 py-0.5 text-xs" onClick={onRevealPrivate}>
                {revealedPrivate ? "Hide again" : "Reveal"}
              </button>
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
