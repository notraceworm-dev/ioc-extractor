import { AlertTriangle, FileText, FolderOpen, FlaskConical, Trash2, Upload, X } from "lucide-react";
import { useMemo, useRef, useState, type DragEvent } from "react";
import { formatBytes } from "../lib/files";

export interface FileChip {
  id: string;
  name: string;
  size: number;
  appended: string;
}

interface InputPanelProps {
  text: string;
  onTextChange: (text: string) => void;
  files: FileChip[];
  onOpenFiles: (files: FileList | File[]) => void;
  onRemoveFile: (id: string) => void;
  onLoadSample: () => void;
  onClear: () => void;
  status: "idle" | "working" | "ready" | "error";
  progress: number;
  stage: string;
  usedWorker: boolean;
  elapsedMs: number;
  errors: string[];
  onDismissErrors: () => void;
}

const ACCEPT =
  ".txt,.log,.csv,.tsv,.json,.eml,.md,.html,.htm,.xml";

/**
 * Chromium lays out a multi-megabyte textarea on the main thread (seconds for
 * 5 MB). Above this size the editor shows a short read-only preview while the
 * full text is kept in memory and analyzed in the worker.
 */
export const MAX_EDITOR_CHARS = 300_000;
const PREVIEW_CHARS = 4_000;

export function InputPanel(props: InputPanelProps) {
  const {
    text,
    onTextChange,
    files,
    onOpenFiles,
    onRemoveFile,
    onLoadSample,
    onClear,
    status,
    progress,
    stage,
    usedWorker,
    elapsedMs,
    errors,
    onDismissErrors,
  } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const truncated = text.length > MAX_EDITOR_CHARS;
  const editorValue = truncated ? text.slice(0, PREVIEW_CHARS) : text;

  const handleDrop = (event: DragEvent<HTMLTextAreaElement>) => {
    event.preventDefault();
    setDragging(false);
    const dropped = Array.from(event.dataTransfer.files ?? []);
    if (dropped.length > 0) onOpenFiles(dropped);
  };

  const lineCount = useMemo(() => (text ? text.split(/\r\n|\r|\n/).length : 0), [text]);

  return (
    <section className="card" aria-labelledby="input-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="input-heading" className="card-title mb-0">
          Input
        </h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => inputRef.current?.click()}>
            <FolderOpen size={16} aria-hidden="true" />
            Open files
          </button>
          <button type="button" className="btn" onClick={onLoadSample}>
            <FlaskConical size={16} aria-hidden="true" />
            Load sample
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClear}>
            <Trash2 size={16} aria-hidden="true" />
            Clear
          </button>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          aria-label="Open log or report files"
          data-testid="file-input"
          onChange={(event) => {
            if (event.target.files) onOpenFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      <label htmlFor="ioc-input" className="label">
        Paste text, logs or a report
      </label>
      <div className="drop-target" data-dragging={dragging ? "true" : "false"}>
        <textarea
          id="ioc-input"
          className="textarea"
          spellCheck={false}
          placeholder={
            "Paste a threat-intel report, Proofpoint/Defender alert, email, firewall log or CSV.\n" +
            "Defanged indicators such as hxxps://evil[.]example and 198[.]51[.]100[.]23 are refanged automatically."
          }
          value={editorValue}
          readOnly={truncated}
          onChange={(event) => onTextChange(event.target.value)}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          aria-describedby="input-help"
        />
      </div>
      <p id="input-help" className="mt-1 flex flex-wrap justify-between gap-2 text-xs text-muted">
        <span>Drag and drop .txt .log .csv .tsv .json .eml .md .html .xml — several at once, 20 MB total.</span>
        <span className="font-mono">
          {text.length.toLocaleString()} chars · {lineCount.toLocaleString()} lines
        </span>
      </p>

      {truncated ? (
        <p className="mt-1 flex items-start gap-2 rounded-lg border border-line bg-surface-2 p-2 text-xs text-muted" role="status">
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-sev-medium" aria-hidden="true" />
          <span>
            Large input kept in memory (~{formatBytes(text.length)}). The editor shows the
            first {PREVIEW_CHARS.toLocaleString()} characters in read-only mode so the tab stays
            responsive; extraction and every export use the entire text. Clear to start over.
          </span>
        </p>
      ) : null}

      {files.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Loaded files">
          {files.map((file) => (
            <li key={file.id}>
              <span className="badge badge-neutral">
                <FileText size={12} aria-hidden="true" />
                <span className="max-w-[16rem] truncate" title={file.name}>
                  {file.name}
                </span>
                <span className="text-faint">{formatBytes(file.size)}</span>
                <button
                  type="button"
                  onClick={() => onRemoveFile(file.id)}
                  aria-label={`Remove ${file.name}`}
                  className="ml-1 rounded-full hover:text-bad"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {errors.length > 0 ? (
        <div className="mt-3 rounded-lg border border-bad/60 p-3 text-sm" role="alert">
          <p className="mb-1 flex items-center gap-2 font-medium text-bad">
            <AlertTriangle size={16} aria-hidden="true" />
            Some files could not be loaded
          </p>
          <ul className="list-inside list-disc text-xs text-muted">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
          <button type="button" className="btn btn-ghost mt-2 text-xs" onClick={onDismissErrors}>
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="mt-3 min-h-[1.5rem]" aria-live="polite">
        {status === "working" ? (
          <div>
            <div className="mb-1 flex items-center justify-between text-xs text-muted">
              <span>
                {usedWorker ? "Analyzing in a Web Worker" : "Analyzing"} — {stage}
              </span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
              aria-label="Extraction progress"
            >
              <div
                className="h-full bg-accent transition-[width] duration-150"
                style={{ width: `${Math.max(4, progress)}%` }}
              />
            </div>
          </div>
        ) : null}
        {status === "ready" ? (
          <p className="flex items-center gap-2 text-xs text-muted">
            <Upload size={12} aria-hidden="true" />
            Analyzed locally in {elapsedMs} ms{usedWorker ? " (Web Worker)" : ""}.
          </p>
        ) : null}
        {status === "error" ? (
          <p className="text-xs text-bad" role="alert">
            Extraction failed. Try a smaller input.
          </p>
        ) : null}
      </div>
    </section>
  );
}
