import { describe, expect, it } from "vitest";
import { COLLISION_EXTENSIONS } from "../lib/domain";
import { extractFilenames, RISKY_EXTENSIONS } from "../lib/filename";

describe("extractFilenames", () => {
  it("extracts a collision-extension file name when it is a path segment", () => {
    expect(extractFilenames("Exfil to files.blob.core.windows.net/exfil/data.zip").map((m) => m.value)).toEqual([
      "data.zip",
    ]);
    expect(extractFilenames("example.com/download/setup.exe").map((m) => m.value)).toEqual([
      "setup.exe",
    ]);
  });

  it("extracts every risky extension that is not also a TLD", () => {
    const extensions = RISKY_EXTENSIONS.filter((ext) => !COLLISION_EXTENSIONS.has(ext));
    const text = extensions.map((ext) => `sample.${ext}`).join(" ");
    const values = extractFilenames(text).map((m) => m.value);
    expect(values).toHaveLength(extensions.length);
    expect(values).toContain("sample.exe");
    expect(values).toContain("sample.7z");
  });

  it("leaves collision-TLD tokens to the domain extractor", () => {
    const text = [...COLLISION_EXTENSIONS].map((ext) => `sample.${ext}`).join(" ");
    expect(extractFilenames(text)).toEqual([]);
  });

  it("keeps underscored archive names that cannot be domains", () => {
    const matches = extractFilenames("Attachment: Payment_Confirmation_2026.zip");
    expect(matches.map((m) => m.value)).toEqual(["Payment_Confirmation_2026.zip"]);
  });

  it("leaves domain-like collision tokens to the domain extractor", () => {
    expect(extractFilenames("open invoice.zip now")).toEqual([]);
    expect(extractFilenames("open README.md now")).toEqual([]);
  });

  it("ignores non-risky extensions", () => {
    expect(extractFilenames("invoice.pdf notes.txt report.docx archive.tar.gz")).toEqual([]);
  });

  it("finds a file name after a Windows path separator", () => {
    const matches = extractFilenames("dropped C:\\ProgramData\\x\\update.ps1 here");
    expect(matches.map((m) => m.value)).toEqual(["update.ps1"]);
  });

  it("does not match inside a longer dotted name", () => {
    expect(extractFilenames("payload.exe.config")).toEqual([]);
  });

  it("is case-insensitive for the extension", () => {
    expect(extractFilenames("PAYLOAD.EXE")[0]?.value).toBe("PAYLOAD.EXE");
  });
});
