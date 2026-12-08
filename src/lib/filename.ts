import { COLLISION_EXTENSIONS, isValidDomain } from "./domain";
import type { RawMatch } from "./types";

/** Risky extensions from BRIEF section 2.1. */
export const RISKY_EXTENSIONS = [
  "exe",
  "dll",
  "scr",
  "bat",
  "cmd",
  "ps1",
  "psm1",
  "vbs",
  "vbe",
  "js",
  "jse",
  "wsf",
  "hta",
  "lnk",
  "iso",
  "img",
  "vhd",
  "msi",
  "msix",
  "jar",
  "docm",
  "xlsm",
  "pptm",
  "one",
  "zip",
  "rar",
  "7z",
] as const;

const FILENAME_RE = new RegExp(
  `(?<![A-Za-z0-9_.-])([A-Za-z0-9][A-Za-z0-9_.-]*\\.(?:${RISKY_EXTENSIONS.join("|")}))(?![A-Za-z0-9_-])(?!\\.[A-Za-z0-9])`,
  "gi",
);

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export function extractFilenames(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  FILENAME_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = FILENAME_RE.exec(text)) !== null) {
    const raw = m[1];
    const ext = extensionOf(raw);
    // A token that is also a valid domain (invoice.zip) is tagged by the
    // domain extractor; avoid double reporting. Path segments (data.zip after
    // "/") cannot be domains, so they stay file names.
    const before = m.index > 0 ? (text[m.index - 1] ?? "") : "";
    const inPath = before === "/" || before === "\\";
    if (COLLISION_EXTENSIONS.has(ext) && isValidDomain(raw) && !inPath) {
      continue;
    }
    matches.push({
      type: "filename",
      value: raw,
      start: m.index,
      end: m.index + raw.length,
    });
  }
  return matches;
}