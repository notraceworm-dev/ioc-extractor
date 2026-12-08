import { describe, expect, it } from "vitest";
import {
  MAX_FILE_BYTES,
  fileBlock,
  formatBytes,
  isAcceptedFile,
  readFileAsText,
  validateFile,
} from "../lib/files";

describe("isAcceptedFile", () => {
  it("accepts the documented extensions", () => {
    for (const name of ["a.txt", "b.log", "c.csv", "d.tsv", "e.json", "f.eml", "g.md", "h.html", "i.xml"]) {
      expect(isAcceptedFile(name)).toBe(true);
    }
  });

  it("rejects anything else", () => {
    expect(isAcceptedFile("malware.exe")).toBe(false);
    expect(isAcceptedFile("README")).toBe(false);
    expect(isAcceptedFile("archive.zip")).toBe(false);
  });
});

describe("validateFile", () => {
  it("accepts a normal file and enforces the total limit", () => {
    expect(validateFile({ name: "log.txt", size: 1024 }, 0)).toBeNull();
    expect(validateFile({ name: "log.txt", size: MAX_FILE_BYTES + 1 }, 0)?.reason).toMatch(/20 MB/);
    expect(validateFile({ name: "log.txt", size: 1024 }, MAX_FILE_BYTES)?.reason).toMatch(
      /20 MB total/,
    );
  });

  it("rejects unsupported types with a helpful message", () => {
    expect(validateFile({ name: "payload.exe", size: 10 }, 0)?.reason).toMatch(/Unsupported/);
  });
});

describe("formatBytes", () => {
  it("formats bytes, kilobytes and megabytes", () => {
    expect(formatBytes(10)).toBe("10 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});

describe("fileBlock", () => {
  it("adds a source header", () => {
    expect(fileBlock("a.txt", "content")).toBe("\n\n# file: a.txt\ncontent");
  });
});

describe("readFileAsText", () => {
  it("reads a File with FileReader", async () => {
    const file = new File(["hello 198.51.100.9"], "a.txt", { type: "text/plain" });
    await expect(readFileAsText(file)).resolves.toBe("hello 198.51.100.9");
  });
});
