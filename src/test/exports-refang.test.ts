import { describe, expect, it } from "vitest";
import { displayValue, toExportRows } from "../lib/exports/common";
import { buildIocCsv, buildSentinelCsv, buildSplunkLookupCsv } from "../lib/exports/csv";
import { buildJson } from "../lib/exports/json";
import { buildKql } from "../lib/exports/kql";
import { buildPlainList } from "../lib/exports/plain";
import { buildSpl } from "../lib/exports/spl";
import { buildStixJson } from "../lib/exports/stix";
import type { Ioc } from "../lib/types";

/**
 * The supervisor scenario: the app is in defanged mode (the default), yet
 * every machine-readable format must contain real values.
 */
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

const IOCS: Ioc[] = [
  ioc({ type: "ipv4", value: "45.155.205.233" }),
  ioc({ type: "url", value: "https://evil.example-bad.org/x.php" }),
  ioc({ type: "domain", value: "evil.example-bad.org" }),
  ioc({ type: "email", value: "billing@fabrikam-invoices.com" }),
];

const rows = toExportRows(IOCS);

describe("machine-readable exports are always refanged", () => {
  it("KQL contains real values, never [.]", () => {
    const kql = buildKql(rows, { generatedAt: new Date("2026-12-09T10:15:00Z") });
    expect(kql).toContain('"45.155.205.233"');
    expect(kql).toContain('"https://evil.example-bad.org/x.php"');
    expect(kql).not.toContain("[.]");
    expect(kql).not.toContain("[@]");
    expect(kql).not.toContain("hxxp");
  });

  it("SPL contains real values", () => {
    const spl = buildSpl(rows);
    expect(spl).toContain('"45.155.205.233"');
    expect(spl).toContain('"https://evil.example-bad.org/x.php"');
    expect(spl).not.toContain("[.]");
  });

  it("Sentinel watchlist CSV contains real values", () => {
    const csv = buildSentinelCsv(rows, new Date("2026-12-09T10:00:00Z"));
    expect(csv).toContain("45.155.205.233");
    expect(csv).toContain("DomainName,evil.example-bad.org,");
    expect(csv).not.toContain("[.]");
    expect(csv).not.toContain("[@]");
  });

  it("Splunk lookup CSV contains real values", () => {
    const csv = buildSplunkLookupCsv(rows);
    expect(csv).toContain("evil.example-bad.org,domain,");
    expect(csv).toContain("billing@fabrikam-invoices.com,email,");
    expect(csv).not.toContain("[.]");
  });

  it("STIX contains real values", () => {
    const stix = buildStixJson(rows, "2026-12-09T00:00:00.000Z");
    expect(stix).toContain("45.155.205.233");
    expect(stix).toContain("https://evil.example-bad.org/x.php");
    expect(stix).not.toContain("[.]");
  });
});

describe("human-shareable exports honour the defang switch", () => {
  it("plain list is defanged when the switch is on and real when off", () => {
    const on = buildPlainList(rows, false, true);
    expect(on).toContain("45[.]155[.]205[.]233");
    expect(on).toContain("hxxps://evil[.]example-bad[.]org/x.php");
    expect(on).toContain("billing[@]fabrikam-invoices[.]com");

    const off = buildPlainList(rows, false, false);
    expect(off).toContain("45.155.205.233");
    expect(off).not.toContain("[.]");
  });

  it("general CSV is defanged when the switch is on", () => {
    const on = buildIocCsv(rows, true);
    expect(on).toContain("45[.]155[.]205[.]233");
    expect(on).toContain("hxxps://evil[.]example-bad[.]org/x.php");
    const off = buildIocCsv(rows, false);
    expect(off).toContain("45.155.205.233");
    expect(off).not.toContain("[.]");
  });

  it("JSON carries both forms regardless of the switch", () => {
    const parsed = JSON.parse(buildJson(rows)) as Array<Record<string, string>>;
    expect(parsed[0]).toMatchObject({
      value: "45.155.205.233",
      value_defanged: "45[.]155[.]205[.]233",
    });
    expect(displayValue(rows[0] as (typeof rows)[number], true)).toBe("45[.]155[.]205[.]233");
  });
});
