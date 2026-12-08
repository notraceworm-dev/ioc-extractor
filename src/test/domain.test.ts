import { describe, expect, it } from "vitest";
import {
  extractDomains,
  fileTagForDomain,
  hasKnownTld,
  isValidDomain,
  overlapsAny,
  overlapsSorted,
  sortSpans,
} from "../lib/domain";

describe("isValidDomain", () => {
  it.each([
    "example.com",
    "sub.example.co.uk",
    "example.xn--p1ai",
    "a-b.example.net",
    "example.zip",
  ])("accepts %s", (value) => expect(isValidDomain(value)).toBe(true));

  it.each([
    "example.invalidtld",
    "localhost",
    "example",
    "-bad.example.com",
    "bad-.example.com",
    "under_score.example.com",
    "",
    "1.2.3.4",
  ])("rejects %s", (value) => {
    expect(isValidDomain(value)).toBe(false);
  });

  it("accepts an absolute FQDN with a trailing dot", () => {
    expect(isValidDomain("example.com.")).toBe(true);
  });

  it("checks the TLD list case-insensitively", () => {
    expect(hasKnownTld("EXAMPLE.COM")).toBe(true);
    expect(hasKnownTld("example.notatld")).toBe(false);
  });
});

describe("fileTagForDomain", () => {
  it("tags a bare file-looking token after a file word", () => {
    expect(fileTagForDomain("invoice.zip", "please open the attachment ", " now")).toBe("file");
    expect(fileTagForDomain("readme.md", "the file ", " explains")).toBe("file");
  });

  it("tags a bare token before an execution verb", () => {
    expect(fileTagForDomain("invoice.zip", "found: ", " was executed by the user")).toBe("file");
  });

  it("returns ambiguous without context", () => {
    expect(fileTagForDomain("report.md", "somewhere ", " in the text")).toBe("ambiguous");
  });

  it("does not tag non-collision TLDs or names with subdomains", () => {
    expect(fileTagForDomain("example.com", "file ", " opened")).toBeNull();
    expect(fileTagForDomain("a.example.md", "file ", " opened")).toBeNull();
  });
});

describe("extractDomains", () => {
  it("extracts and lowercases domains with known TLDs", () => {
    const matches = extractDomains("Visit EVIL.Example.COM and sub.example.co.uk.");
    expect(matches.map((m) => m.value)).toEqual(["evil.example.com", "sub.example.co.uk"]);
  });

  it("never treats a path segment as a domain", () => {
    const matches = extractDomains("Exfil to files.blob.core.windows.net/exfil/data.zip");
    expect(matches.map((m) => m.value)).toEqual(["files.blob.core.windows.net"]);
    expect(matches.map((m) => m.value)).not.toContain("data.zip");
  });

  it("does not report a file name in a URL path as a domain", () => {
    expect(extractDomains("see https://x.example.org/a/b/readme.md")).toEqual([]);
  });

  it("ignores unknown TLDs, versions and IPs", () => {
    expect(extractDomains("10.0.19045.1234 v4.2.1 example.notatld file.txt")).toEqual([]);
  });

  it("skips spans already claimed by URLs or emails", () => {
    const text = "https://skip.example.com/a and keep.example.org";
    const start = text.indexOf("skip.example.com");
    const matches = extractDomains(text, {
      skip: [{ start, end: start + "skip.example.com".length }],
    });
    expect(matches.map((m) => m.value)).toEqual(["keep.example.org"]);
  });

  it("tags collision TLDs from the surrounding words", () => {
    const matches = extractDomains("The attachment invoice.zip was opened. See notes.md for details.");
    const zip = matches.find((m) => m.value === "invoice.zip");
    expect(zip?.tags).toContain("Possible file name");
    const md = matches.find((m) => m.value === "notes.md");
    expect(md?.tags).toContain("Ambiguous (file-extension TLD)");
  });
});

describe("overlapsAny", () => {
  it("detects overlap but not adjacency", () => {
    expect(overlapsAny({ start: 2, end: 5 }, [{ start: 4, end: 9 }])).toBe(true);
    expect(overlapsAny({ start: 2, end: 4 }, [{ start: 4, end: 9 }])).toBe(false);
  });

  it("sorts unsorted span lists", () => {
    expect(
      overlapsAny({ start: 10, end: 12 }, [
        { start: 30, end: 40 },
        { start: 5, end: 11 },
      ]),
    ).toBe(true);
  });
});

describe("sorted span helpers", () => {
  it("sorts spans by start", () => {
    expect(sortSpans([{ start: 5, end: 6 }, { start: 1, end: 2 }])).toEqual([
      { start: 1, end: 2 },
      { start: 5, end: 6 },
    ]);
  });

  it("binary-searches sorted spans for overlaps", () => {
    const spans = [
      { start: 0, end: 5 },
      { start: 10, end: 15 },
      { start: 20, end: 25 },
    ];
    expect(overlapsSorted({ start: 4, end: 11 }, spans)).toBe(true);
    expect(overlapsSorted({ start: 6, end: 9 }, spans)).toBe(false);
    expect(overlapsSorted({ start: 26, end: 30 }, spans)).toBe(false);
    expect(overlapsSorted({ start: 0, end: 1 }, [])).toBe(false);
  });
});
