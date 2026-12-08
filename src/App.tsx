import { AlertTriangle, X } from "lucide-react";
import { EmptyState } from "./components/EmptyState";
import { ExportPanel } from "./components/ExportPanel";
import { InputPanel } from "./components/InputPanel";
import { ResultsTable } from "./components/ResultsTable";
import { SettingsPanel } from "./components/SettingsPanel";
import { SummaryBar } from "./components/SummaryBar";
import { Footer, TopBar } from "./components/Chrome";
import { useWorkspace } from "./hooks/useWorkspace";

export default function App() {
  const w = useWorkspace();
  const { extraction } = w;

  return (
    <div className="min-h-screen">
      <TopBar />
      <main className="mx-auto max-w-[1400px] px-6 py-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
          <div className="space-y-6">
            <InputPanel
              text={w.text}
              onTextChange={w.setText}
              files={w.files}
              onOpenFiles={w.handleFiles}
              onRemoveFile={w.handleRemoveFile}
              onLoadSample={w.handleLoadSample}
              onClear={w.handleClear}
              status={extraction.status}
              progress={extraction.progress}
              stage={extraction.stage}
              usedWorker={extraction.usedWorker}
              elapsedMs={extraction.elapsedMs}
              errors={w.fileErrors}
              onDismissErrors={() => w.setFileErrors([])}
            />
            <SettingsPanel
              settings={w.settings}
              onChange={w.updateSettings}
              benignText={w.benignText}
              onBenignTextChange={w.handleBenignText}
              onReset={w.handleResetSettings}
              onClearAllData={w.handleClearAllData}
            />
          </div>

          <div className="space-y-6">
            <section className="card" aria-labelledby="results-heading">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="results-heading" className="card-title mb-0">
                  Results
                </h2>
                <span className="text-xs text-muted">
                  {w.rows.length.toLocaleString()} shown · {w.totalVisible.toLocaleString()} visible ·{" "}
                  {extraction.iocs.length.toLocaleString()} extracted
                </span>
              </div>

              <SummaryBar
                counts={w.counts}
                total={w.totalVisible}
                activeType={w.typeFilter}
                onSelectType={w.setTypeFilter}
                hiddenBenign={w.hiddenBenign}
                hiddenPrivate={w.hiddenPrivate}
                onRevealBenign={() => w.setRevealBenign((value) => !value)}
                onRevealPrivate={() => w.setRevealPrivate((value) => !value)}
                revealedBenign={w.revealBenign}
                revealedPrivate={w.revealPrivate}
              />

              <div className="mb-3 flex flex-wrap items-center gap-3">
                <div className="min-w-[12rem] flex-1">
                  <label htmlFor="ioc-search" className="sr-only">
                    Search indicators
                  </label>
                  <input
                    id="ioc-search"
                    className="input"
                    type="search"
                    placeholder="Search value, tag, line or context…"
                    value={w.query}
                    onChange={(event) => w.setQuery(event.target.value)}
                  />
                </div>
                <label
                  htmlFor="toolbar-defang"
                  className="flex cursor-pointer items-center gap-2 text-sm text-muted"
                >
                  <input
                    id="toolbar-defang"
                    type="checkbox"
                    className="h-4 w-4 accent-[var(--color-accent)]"
                    checked={w.settings.defang}
                    onChange={(event) => w.updateSettings({ defang: event.target.checked })}
                  />
                  Defang
                </label>
              </div>

              {w.notice ? (
                <div className="mb-3 flex items-start justify-between gap-2 rounded-lg border border-line bg-surface-2 p-2 text-xs">
                  <span className="flex items-center gap-1">
                    <AlertTriangle size={12} aria-hidden="true" />
                    {w.notice}
                  </span>
                  <button
                    type="button"
                    aria-label="Dismiss notice"
                    onClick={() => w.setNotice(null)}
                    className="text-muted hover:text-fg"
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                </div>
              ) : null}

              {w.rows.length > 0 ? (
                <ResultsTable
                  rows={w.rows}
                  selected={w.selected}
                  sort={w.sort}
                  defang={w.settings.defang}
                  copy={w.copy}
                  onSort={w.handleSort}
                  onToggleRow={w.toggleRow}
                  onToggleAll={w.toggleAllRows}
                  onSelectAll={w.selectAll}
                  onSelectNone={w.clearSelection}
                  onInvert={w.invertSelection}
                />
              ) : extraction.status === "working" ? (
                <p className="py-10 text-center text-sm text-muted" aria-live="polite">
                  Extracting indicators…
                </p>
              ) : (
                <EmptyState hasText={w.text.trim().length > 0} />
              )}
            </section>

            <ExportPanel
              rows={w.exportRows}
              totalVisible={w.rows.length}
              selectedCount={w.selectedRows.length}
              settings={w.settings}
              onError={w.setNotice}
            />
          </div>
        </div>
        <Footer />
      </main>
    </div>
  );
}
