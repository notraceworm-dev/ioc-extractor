import { describe, expect, it } from "vitest";
import type { ExportRow } from "../lib/exports/common";
import { buildSpl, splQuote } from "../lib/exports/spl";

function row(type: ExportRow["type"], value: string): ExportRow {
  return {
    type,
    label: type.toUpperCase(),
    value,
    valueDefanged: value,
    count: 1,
    firstLine: 1,
    tags: "",
    context: "",
  };
}

describe("splQuote", () => {
  it("escapes backslashes and double quotes", () => {
    expect(splQuote("plain")).toBe('"plain"');
    expect(splQuote('a"b')).toBe('"a\\"b"');
    expect(splQuote("a\\b")).toBe('"a\\\\b"');
  });
});

describe("buildSpl", () => {
  const rows = [
    row("ipv4", "198.51.100.23"),
    row("domain", "evil.example.com"),
    row("sha256", "c".repeat(64)),
    row("email", "user@example.com"),
    row("registry", "HKLM\\Software\\X"),
  ];

  it("builds per-type searches with the selected lookback", () => {
    const spl = buildSpl(rows, { lookbackDays: 7, generatedAt: new Date("2026-12-09T00:00:00Z") });
    expect(spl).toContain("Generated 2026-12-09");
    expect(spl).toContain("lookback 7d");
    expect(spl).toContain("index=* (src_ip IN (\"198.51.100.23\") OR dest_ip IN (\"198.51.100.23\")");
    expect(spl).toContain("earliest=-7d");
    expect(spl).toContain("url_domain IN (\"evil.example.com\")");
    expect(spl).toContain("sha256 IN (");
    expect(spl).toContain("stats count min(_time) as first_seen");
    expect(spl).toContain("registry_key IN (");
  });

  it("escapes quotes and backslashes inside values", () => {
    const spl = buildSpl([row("filename", 'weird"name.exe')]);
    expect(spl).toContain('"weird\\"name.exe"');
    const backslash = buildSpl([row("registry", "HKLM\\Software\\X")]);
    expect(backslash).toContain('"HKLM\\\\Software\\\\X"');
  });

  it("handles an empty selection", () => {
    expect(buildSpl([])).toContain("# No indicators selected.");
  });
});
