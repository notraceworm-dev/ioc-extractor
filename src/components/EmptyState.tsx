import { ScanSearch } from "lucide-react";

export function EmptyState({ hasText }: { hasText: boolean }) {
  return (
    <div className="rounded-lg border border-dashed border-line p-6 text-center">
      <ScanSearch className="mx-auto mb-2 text-faint" size={28} aria-hidden="true" />
      {hasText ? (
        <>
          <h3 className="mb-1 text-sm font-semibold">No indicators match</h3>
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-muted">
            The input was read, but nothing matched the enabled rules or filters. Try clearing the
            search, choosing “All types” or revealing filtered rows. Version numbers, GUIDs, MAC
            addresses and timestamps are deliberately ignored.
          </p>
        </>
      ) : (
        <>
          <h3 className="mb-1 text-sm font-semibold">Nothing pasted yet</h3>
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-muted">
            Paste a threat-intel report, alert email, firewall log or CSV on the left, drop files
            onto the box, or load the built-in sample. Everything is extracted locally — no data
            leaves the browser.
          </p>
        </>
      )}
    </div>
  );
}
