import { describe, expect, it } from "vitest";
import {
  filterMachineExportRows,
  isAmbiguousDomainRow,
  toExportRows,
} from "../lib/exports/common";
import { buildIocCsv, buildSentinelCsv, buildSplunkLookupCsv } from "../lib/exports/csv";
import { buildJson } from "../lib/exports/json";
import { buildKql } from "../lib/exports/kql";
import { buildPlainList } from "../lib/exports/plain";
import { buildSpl } from "../lib/exports/spl";
import { buildStixJson } from "../lib/exports/stix";
import type { Ioc } from "../lib/types";

function ioc(partial: Partial<Ioc> & Pick<Ioc, "type" | "value">): Ioc {
  return {
    original: partial.value,
    count: 1,
    firstLine: 1,
    context: "",
    tags: [],
    ...partial,
  };
}

const ROWS = toExportRows([
  ioc({
    type: "domain",
    value: "readme.md",
    tags: ["Ambiguous (file-extension TLD)"],
  }),
  ioc({
    type: "domain",
    value: "invoice.zip",
    tags: ["Possible file name"],
  }),
  ioc({ type: "domain", value: "evil.example-bad.com" }),
]);

describe("ambiguous file-extension domains", () => {
  it("identifies both ambiguous tags", () => {
    expect(isAmbiguousDomainRow(ROWS[0] as (typeof ROWS)[number])).toBe(true);
    expect(isAmbiguousDomainRow(ROWS[1] as (typeof ROWS)[number])).toBe(true);
    expect(isAmbiguousDomainRow(ROWS[2] as (typeof ROWS)[number])).toBe(false);
  });

  it("filters them out by default and keeps them when included", () => {
    expect(filterMachineExportRows(ROWS, false).map((row) => row.value)).toEqual([
      "evil.example-bad.com",
    ]);
    expect(filterMachineExportRows(ROWS, true).map((row) => row.value)).toEqual([
      "readme.md",
      "invoice.zip",
      "evil.example-bad.com",
    ]);
  });

  it("excludes them from every machine format when the setting is off", () => {
    const machine = filterMachineExportRows(ROWS, false);
    const outputs = [
      buildKql(machine),
      buildSpl(machine),
      buildSentinelCsv(machine, new Date("2026-12-09T00:00:00Z")),
      buildSplunkLookupCsv(machine),
      buildStixJson(machine, "2026-12-09T00:00:00.000Z"),
    ];
    for (const output of outputs) {
      expect(output).toContain("evil.example-bad.com");
      expect(output).not.toContain("readme.md");
      expect(output).not.toContain("invoice.zip");
    }
  });

  it("includes them in machine formats when the setting is on", () => {
    const machine = filterMachineExportRows(ROWS, true);
    for (const output of [
      buildKql(machine),
      buildSpl(machine),
      buildSentinelCsv(machine, new Date("2026-12-09T00:00:00Z")),
      buildSplunkLookupCsv(machine),
      buildStixJson(machine, "2026-12-09T00:00:00.000Z"),
    ]) {
      expect(output).toContain("readme.md");
      expect(output).toContain("invoice.zip");
    }
  });

  it("keeps them in the table and human-shareable exports", () => {
    expect(buildPlainList(ROWS, false, false)).toContain("readme.md");
    expect(buildIocCsv(ROWS, false)).toContain("readme.md");
    expect(buildJson(ROWS)).toContain("readme.md");
  });
});
