import { AlertTriangle, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState } from "./components/EmptyState";
import { ExportPanel } from "./components/ExportPanel";
import { InputPanel, type FileChip } from "./components/InputPanel";
import { ResultsTable } from "./components/ResultsTable";
import { SettingsPanel } from "./components/SettingsPanel";
import { SummaryBar } from "./components/SummaryBar";
import { Footer, TopBar } from "./components/Chrome";
import { useCopy } from "./hooks/useCopy";
import { useExtraction } from "./hooks/useExtraction";
import { parseBenignList, serialiseBenignList } from "./lib/benign";
import { applyFilters, type AppSettings } from "./lib/filters";
import {
  fileBlock,
  readFileAsText,
  validateFile,
} from "./lib/files";
import { stripMarkup, shouldStripMarkup } from "./lib/markup";
import { countByType, filterIocs, sortIocs, type SortKey, type SortState } from "./lib/table";
import { iocId, type Ioc, type IocType } from "./lib/types";
import { SAMPLE_REPORT } from "./data/samples";
import {
  clearAllData,
  defaultSettings,
  loadSettings,
  saveSettings,
} from "./data/storage";

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [benignText, setBenignText] = useState(() => serialiseBenignList(settings.benignList));
  const [text, setText] = useState("");
  const [files, setFiles] = useState<FileChip[]>([]);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<IocType | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortState>({ key: "firstLine", dir: "asc" });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [revealBenign, setRevealBenign] = useState(false);
  const [revealPrivate, setRevealPrivate] = useState(false);

  const extraction = useExtraction(text, settings.extractHosts);
  const copy = useCopy();

  useEffect(() => {
    const timer = window.setTimeout(() => saveSettings(settings), 300);
    return () => window.clearTimeout(timer);
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((previous) => ({ ...previous, ...patch }));
  }, []);

  const handleBenignText = (value: string) => {
    setBenignText(value);
    updateSettings({ benignList: parseBenignList(value) });
  };

  const baseFilters = useMemo(
    () =>
      applyFilters(extraction.iocs, {
        hideBenign: settings.hideBenign,
        hidePrivate: settings.hidePrivate,
        benignSubdomains: settings.benignSubdomains,
        benignList: settings.benignList,
      }),
    [extraction.iocs, settings.hideBenign, settings.hidePrivate, settings.benignSubdomains, settings.benignList],
  );

  const displayFilters = useMemo(
    () =>
      applyFilters(extraction.iocs, {
        hideBenign: settings.hideBenign && !revealBenign,
        hidePrivate: settings.hidePrivate && !revealPrivate,
        benignSubdomains: settings.benignSubdomains,
        benignList: settings.benignList,
      }),
    [
      extraction.iocs,
      settings.hideBenign,
      settings.hidePrivate,
      settings.benignSubdomains,
      settings.benignList,
      revealBenign,
      revealPrivate,
    ],
  );

  const rows = useMemo(
    () => sortIocs(filterIocs(displayFilters.visible, { type: typeFilter, query }), sort),
    [displayFilters.visible, typeFilter, query, sort],
  );
  const counts = useMemo(() => countByType(displayFilters.visible), [displayFilters.visible]);
  const totalVisible = displayFilters.visible.length;
  const selectedRows = rows.filter((ioc) => selected.has(iocId(ioc)));
  const exportRows: Ioc[] = selectedRows.length > 0 ? selectedRows : rows;

  const resetView = () => {
    setSelected(new Set());
    setTypeFilter(null);
    setQuery("");
    setRevealBenign(false);
    setRevealPrivate(false);
    setNotice(null);
  };

  const handleClear = () => {
    setText("");
    setFiles([]);
    setFileErrors([]);
    resetView();
  };

  const handleLoadSample = () => {
    setText(SAMPLE_REPORT);
    setFiles([]);
    setFileErrors([]);
    resetView();
  };

  const handleResetSettings = () => {
    const defaults = defaultSettings();
    setSettings(defaults);
    setBenignText(serialiseBenignList(defaults.benignList));
    setRevealBenign(false);
    setRevealPrivate(false);
    setNotice("Settings reset to defaults.");
  };

  const handleClearAllData = () => {
    clearAllData();
    handleResetSettings();
    handleClear();
    setNotice("All saved data was cleared from this browser.");
  };

  const handleFiles = useCallback(
    async (incoming: FileList | File[]) => {
      const list = Array.from(incoming);
      const errors: string[] = [];
      const accepted: FileChip[] = [];
      let total = files.reduce((sum, file) => sum + file.size, 0);

      for (const [index, file] of list.entries()) {
        const rejection = validateFile(file, total);
        if (rejection) {
          errors.push(`${rejection.name}: ${rejection.reason}`);
          continue;
        }
        try {
          const raw = await readFileAsText(file);
          const content = shouldStripMarkup(file.name) ? stripMarkup(raw) : raw;
          total += file.size;
          accepted.push({
            id: `${file.name}-${file.size}-${Date.now()}-${index}`,
            name: file.name,
            size: file.size,
            appended: fileBlock(file.name, content),
          });
        } catch (error) {
          errors.push(error instanceof Error ? error.message : `Could not read ${file.name}.`);
        }
      }

      if (accepted.length > 0) {
        setFiles((previous) => [...previous, ...accepted]);
        setText((previous) => previous + accepted.map((file) => file.appended).join(""));
      }
      if (errors.length > 0) setFileErrors((previous) => [...previous, ...errors]);
    },
    [files],
  );

  const handleRemoveFile = (id: string) => {
    const chip = files.find((file) => file.id === id);
    if (chip) setText((previous) => previous.replace(chip.appended, ""));
    setFiles((previous) => previous.filter((file) => file.id !== id));
  };

  const toggleRow = (id: string) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllRows = () => {
    const allSelected = rows.length > 0 && rows.every((ioc) => selected.has(iocId(ioc)));
    setSelected((previous) => {
      const next = new Set(previous);
      for (const ioc of rows) {
        if (allSelected) next.delete(iocId(ioc));
        else next.add(iocId(ioc));
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelected((previous) => {
      const next = new Set(previous);
      for (const ioc of rows) next.add(iocId(ioc));
      return next;
    });
  };

  const invertSelection = () => {
    setSelected((previous) => {
      const next = new Set(previous);
      for (const ioc of rows) {
        const id = iocId(ioc);
        if (next.has(id)) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  };

  const handleSort = (key: SortKey) => {
    setSort((previous) =>
      previous.key === key
        ? { key, dir: previous.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" },
    );
  };

  return (
    <div className="min-h-screen">
      <TopBar />
      <main className="mx-auto max-w-[1400px] px-6 py-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
          <div className="space-y-6">
            <InputPanel
              text={text}
              onTextChange={setText}
              files={files}
              onOpenFiles={handleFiles}
              onRemoveFile={handleRemoveFile}
              onLoadSample={handleLoadSample}
              onClear={handleClear}
              status={extraction.status}
              progress={extraction.progress}
              stage={extraction.stage}
              usedWorker={extraction.usedWorker}
              elapsedMs={extraction.elapsedMs}
              errors={fileErrors}
              onDismissErrors={() => setFileErrors([])}
            />
            <SettingsPanel
              settings={settings}
              onChange={updateSettings}
              benignText={benignText}
              onBenignTextChange={handleBenignText}
              onReset={handleResetSettings}
              onClearAllData={handleClearAllData}
            />
          </div>

          <div className="space-y-6">
            <section className="card" aria-labelledby="results-heading">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="results-heading" className="card-title mb-0">
                  Results
                </h2>
                <span className="text-xs text-muted">
                  {rows.length.toLocaleString()} shown · {totalVisible.toLocaleString()} visible ·{" "}
                  {extraction.iocs.length.toLocaleString()} extracted
                </span>
              </div>

              <SummaryBar
                counts={counts}
                total={totalVisible}
                activeType={typeFilter}
                onSelectType={setTypeFilter}
                hiddenBenign={baseFilters.hiddenBenign.length}
                hiddenPrivate={baseFilters.hiddenPrivate.length}
                onRevealBenign={() => setRevealBenign((value) => !value)}
                onRevealPrivate={() => setRevealPrivate((value) => !value)}
                revealedBenign={revealBenign}
                revealedPrivate={revealPrivate}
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
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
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
                    checked={settings.defang}
                    onChange={(event) => updateSettings({ defang: event.target.checked })}
                  />
                  Defang
                </label>
              </div>

              {notice ? (
                <div className="mb-3 flex items-start justify-between gap-2 rounded-lg border border-line bg-surface-2 p-2 text-xs">
                  <span className="flex items-center gap-1">
                    <AlertTriangle size={12} aria-hidden="true" />
                    {notice}
                  </span>
                  <button
                    type="button"
                    aria-label="Dismiss notice"
                    onClick={() => setNotice(null)}
                    className="text-muted hover:text-fg"
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                </div>
              ) : null}

              {rows.length > 0 ? (
                <ResultsTable
                  rows={rows}
                  selected={selected}
                  sort={sort}
                  defang={settings.defang}
                  copy={copy}
                  onSort={handleSort}
                  onToggleRow={toggleRow}
                  onToggleAll={toggleAllRows}
                  onSelectAll={selectAll}
                  onSelectNone={() => setSelected(new Set())}
                  onInvert={invertSelection}
                />
              ) : extraction.status === "working" ? (
                <p className="py-10 text-center text-sm text-muted" aria-live="polite">
                  Extracting indicators…
                </p>
              ) : (
                <EmptyState hasText={text.trim().length > 0} />
              )}
            </section>

            <ExportPanel
              rows={exportRows}
              totalVisible={rows.length}
              selectedCount={selectedRows.length}
              settings={settings}
              onError={setNotice}
            />
          </div>
        </div>
        <Footer />
      </main>
    </div>
  );
}
