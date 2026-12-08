export const ACCEPTED_EXTENSIONS: readonly string[] = [
  "txt",
  "log",
  "csv",
  "tsv",
  "json",
  "eml",
  "md",
  "html",
  "htm",
  "xml",
];

export const MAX_FILE_BYTES = 20 * 1024 * 1024;

export function isAcceptedFile(name: string): boolean {
  const dot = name.lastIndexOf(".");
  const ext = dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
  return ACCEPTED_EXTENSIONS.includes(ext);
}

export interface FileRejection {
  name: string;
  reason: string;
}

/** Validate one file against the extension allow-list and the shared 20 MB cap. */
export function validateFile(
  file: { name: string; size: number },
  currentTotalBytes: number,
): FileRejection | null {
  if (!isAcceptedFile(file.name)) {
    return {
      name: file.name,
      reason: "Unsupported file type. Use .txt .log .csv .tsv .json .eml .md .html or .xml.",
    };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { name: file.name, reason: "File is larger than the 20 MB limit." };
  }
  if (currentTotalBytes + file.size > MAX_FILE_BYTES) {
    return { name: file.name, reason: "Adding this file would exceed the 20 MB total limit." };
  }
  return null;
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsText(file);
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function fileBlock(name: string, content: string): string {
  return `\n\n# file: ${name}\n${content}`;
}
