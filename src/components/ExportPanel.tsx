import {
  Braces,
  Check,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  FileText,
  ListTree,
  ShieldCheck,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useCopy } from "../hooks/useCopy";
import { downloadFile, exportFilename } from "../lib/download";
import { lookbackLabel, type AppSettings } from "../lib/filters";
import { filterMachineExportRows, toExportRows } from "../lib/exports/common";
import { buildIocCsv, buildSentinelCsv, buildSplunkLookupCsv } from "../lib/exports/csv";
import { buildJson } from "../lib/exports/json";
import { buildKql } from "../lib/exports/kql";
import { buildPlainList } from "../lib/exports/plain";
import { buildSpl } from "../lib/exports/spl";
import { buildStixJson } from "../lib/exports/stix";
import type { Ioc } from "../lib/types";

interface ExportPanelProps {
  rows: Ioc[];
  totalVisible: number;
  selectedCount: number;
  settings: AppSettings;
  onError: (message: string) => void;
}

interface ActionButtonProps {
  icon: ReactNode;
  children: ReactNode;
  onClick: () => void;
  copied?: boolean;
  failed?: boolean;
  label?: string;
}

function ActionButton({ icon, children, onClick, copied, failed, label }: ActionButtonProps) {
  return (
    <button type="button" className="btn text-xs" onClick={onClick} aria-label={label}>
      {copied ? <Check size={14} aria-hidden="true" /> : failed ? <X size={14} aria-hidden="true" /> : icon}
      {copied ? "Copied" : failed ? "Copy failed" : children}
    </button>
  );
}

export function ExportPanel({ rows, totalVisible, selectedCount, settings, onError }: ExportPanelProps) {
  const copy = useCopy();
  const exportRows = toExportRows(rows);
  const machineRows = filterMachineExportRows(exportRows, settings.includeAmbiguousDomains);
  const ambiguousExcluded = exportRows.length - machineRows.length;
  const scope =
    selectedCount > 0
      ? `${selectedCount} selected indicator${selectedCount === 1 ? "" : "s"}`
      : `all ${totalVisible} visible indicator${totalVisible === 1 ? "" : "s"}`;

  const handleDownload = (
    filename: string,
    content: string,
    mime: string,
    rowCount = exportRows.length,
  ) => {
    if (rowCount === 0) {
      onError("Nothing to export. Add input, widen the filters or enable ambiguous domains.");
      return;
    }
    try {
      downloadFile(filename, content, mime);
    } catch {
      onError("The browser blocked the download.");
    }
  };

  const copyValue = async (kind: "plain" | "kql" | "spl") => {
    const sourceRows = kind === "plain" ? exportRows : machineRows;
    if (sourceRows.length === 0) {
      onError(
        kind === "plain"
          ? "Nothing to copy. Add input or widen the filters first."
          : "No machine-readable indicators. Ambiguous domains are excluded by the current setting.",
      );
      return;
    }
    const text =
      kind === "plain"
        ? buildPlainList(sourceRows, settings.groupPlainList, settings.defang)
        : kind === "kql"
          ? buildKql(sourceRows, { lookbackDays: settings.lookbackDays })
          : buildSpl(sourceRows, { lookbackDays: settings.lookbackDays });
    await copy.copy(text, kind);
  };

  const slug = "ioc-extractor";

  return (
    <section className="card" aria-labelledby="export-heading">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="export-heading" className="card-title mb-0">
          Exports
        </h2>
        <span className="text-xs text-muted">
          Exporting {scope} · lookback {lookbackLabel(settings.lookbackDays)} ·{" "}
          {settings.defang ? "defanged" : "refanged"}
        </span>
      </div>

      <p className="mb-3 text-xs leading-relaxed text-muted">
        Hunting and blocking formats — KQL, SPL, Sentinel watchlist, Splunk lookup and STIX —
        always use real, refanged values so they match in the SIEM. The plain list, CSV and Copy
        follow the Defang switch; JSON contains both value and value_defanged.
      </p>

      {ambiguousExcluded > 0 && !settings.includeAmbiguousDomains ? (
        <p className="mb-3 text-xs text-warn" role="status">
          {ambiguousExcluded} ambiguous domain{ambiguousExcluded === 1 ? "" : "s"} excluded from
          hunting and blocking exports (setting).
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Lists and data
          </h3>
          <div className="flex flex-wrap gap-2">
            <ActionButton
              icon={<Copy size={14} aria-hidden="true" />}
              onClick={() => void copyValue("plain")}
              copied={copy.copied === "plain"}
              failed={copy.failed === "plain"}
              label="Copy plain list"
            >
              Plain list
            </ActionButton>
            <ActionButton
              icon={<FileText size={14} aria-hidden="true" />}
              onClick={() =>
                handleDownload(
                  exportFilename(slug, "txt"),
                  buildPlainList(exportRows, settings.groupPlainList, settings.defang),
                  "text/plain;charset=utf-8",
                )
              }
              label="Download plain list"
            >
              .txt
            </ActionButton>
            <ActionButton
              icon={<FileSpreadsheet size={14} aria-hidden="true" />}
              onClick={() =>
                handleDownload(exportFilename(slug, "csv"), buildIocCsv(exportRows, settings.defang), "text/csv;charset=utf-8")
              }
              label="Download CSV"
            >
              CSV
            </ActionButton>
            <ActionButton
              icon={<FileJson size={14} aria-hidden="true" />}
              onClick={() =>
                handleDownload(exportFilename(slug, "json"), buildJson(exportRows), "application/json")
              }
              label="Download JSON"
            >
              JSON
            </ActionButton>
            <ActionButton
              icon={<ShieldCheck size={14} aria-hidden="true" />}
              onClick={() =>
                handleDownload(
                  exportFilename(slug, "sentinel.csv"),
                  buildSentinelCsv(machineRows),
                  "text/csv;charset=utf-8",
                  machineRows.length,
                )
              }
              label="Download Microsoft Sentinel watchlist CSV"
            >
              Sentinel watchlist
            </ActionButton>
            <ActionButton
              icon={<ListTree size={14} aria-hidden="true" />}
              onClick={() =>
                handleDownload(
                  exportFilename(slug, "splunk-lookup.csv"),
                  buildSplunkLookupCsv(machineRows),
                  "text/csv;charset=utf-8",
                  machineRows.length,
                )
              }
              label="Download Splunk lookup CSV"
            >
              Splunk lookup
            </ActionButton>
            <ActionButton
              icon={<Braces size={14} aria-hidden="true" />}
              onClick={() =>
                handleDownload(
                  exportFilename(slug, "stix.json"),
                  buildStixJson(machineRows),
                  "application/json",
                  machineRows.length,
                )
              }
              label="Download STIX 2.1 bundle"
            >
              STIX 2.1
            </ActionButton>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Hunting queries
          </h3>
          <div className="flex flex-wrap gap-2">
            <ActionButton
              icon={<FileCode2 size={14} aria-hidden="true" />}
              onClick={() => void copyValue("kql")}
              copied={copy.copied === "kql"}
              failed={copy.failed === "kql"}
              label="Copy KQL hunting query"
            >
              Copy KQL
            </ActionButton>
            <ActionButton
              icon={<FileCode2 size={14} aria-hidden="true" />}
              onClick={() => void copyValue("spl")}
              copied={copy.copied === "spl"}
              failed={copy.failed === "spl"}
              label="Copy Splunk SPL hunting query"
            >
              Copy SPL
            </ActionButton>
            <ActionButton
              icon={<Download size={14} aria-hidden="true" />}
              onClick={() =>
                handleDownload(
                  exportFilename(slug, "kql.txt"),
                  buildKql(machineRows, { lookbackDays: settings.lookbackDays }),
                  "text/plain;charset=utf-8",
                  machineRows.length,
                )
              }
              label="Download KQL hunting query"
            >
              KQL .txt
            </ActionButton>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-muted">
            <strong className="text-fg">Sentinel:</strong> create a watchlist, upload the CSV and map{" "}
            <span className="font-mono">Indicator</span> as the search key.{" "}
            <strong className="text-fg">STIX:</strong> bundles use deterministic UUIDv5 ids; CVE,
            ATT&amp;CK and Bitcoin values use extension observables.
          </p>
        </div>
      </div>
    </section>
  );
}
