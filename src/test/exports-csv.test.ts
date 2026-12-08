import { describe, expect, it } from "vitest";
import { defangValue } from "../lib/defang";
import type { ExportRow } from "../lib/exports/common";
import {
  buildIocCsv,
  buildSentinelCsv,
  buildSplunkLookupCsv,
  csvEscape,
  sentinelIndicatorType,
} from "../lib/exports/csv";
import { buildJson } from "../lib/exports/json";
import { buildPlainList } from "../lib/exports/plain";

function row(partial: Partial<ExportRow> & Pick<ExportRow, "type" | "value">): ExportRow {
  return {
    label: partial.type.toUpperCase(),
    valueDefanged: defangValue(partial.type, partial.value),
    count: 1,
    firstLine: 1,
    tags: "",
    context: "",
    ...partial,
  };
}

const ROWS: ExportRow[] = [
  row({ type: "ipv4", label: "IPv4", value: "198.51.100.23", count: 2, firstLine: 3 }),
  row({ type: "domain", label: "Domain", value: "evil.example.com", tags: "Possible file name" }),
  row({ type: "sha256", label: "SHA-256", value: "ff", context: 'quoted "x", comma' }),
];

describe("csvEscape", () => {
  it("quotes only when needed and doubles quotes", () => {
    expect(csvEscape("plain")).toBe("plain");
    expect(csvEscape(2)).toBe("2");
    expect(csvEscape("a,b")).toBe('"a,b"');
    expect(csvEscape('a"b')).toBe('"a""b"');
    expect(csvEscape("a\nb")).toBe('"a\nb"');
    expect(csvEscape("a\r\nb")).toBe('"a\r\nb"');
  });
});

describe("buildIocCsv", () => {
  it("honours the defang switch for the general CSV", () => {
    const defanged = buildIocCsv(ROWS, true).slice(1).split("\r\n");
    expect(defanged[1]).toBe("ipv4,198[.]51[.]100[.]23,2,3,,");
    const refanged = buildIocCsv(ROWS, false).slice(1).split("\r\n");
    expect(refanged[1]).toBe("ipv4,198.51.100.23,2,3,,");
  });

  it("starts with a BOM, has the exact header and CRLF endings", () => {
    const csv = buildIocCsv(ROWS);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines[0]).toBe("type,value,count,first_line,tags,context");
    expect(lines[1]).toBe("ipv4,198.51.100.23,2,3,,");
    expect(lines[3]).toBe('sha256,ff,1,1,,"quoted ""x"", comma"');
    expect(csv.endsWith("\r\n")).toBe(true);
  });
});

describe("sentinel CSV", () => {
  it("maps types to Sentinel indicator types", () => {
    expect(sentinelIndicatorType("ipv4")).toBe("IPv4");
    expect(sentinelIndicatorType("ipv6")).toBe("IPv6");
    expect(sentinelIndicatorType("domain")).toBe("DomainName");
    expect(sentinelIndicatorType("url")).toBe("Url");
    expect(sentinelIndicatorType("md5")).toBe("FileHash-MD5");
    expect(sentinelIndicatorType("sha1")).toBe("FileHash-SHA1");
    expect(sentinelIndicatorType("sha256")).toBe("FileHash-SHA256");
    expect(sentinelIndicatorType("sha512")).toBe("FileHash-SHA512");
    expect(sentinelIndicatorType("cve")).toBe("Other");
  });

  it("uses Indicator as second column and a fixed date", () => {
    const csv = buildSentinelCsv(ROWS, new Date("2026-12-09T10:00:00Z"));
    const lines = csv.slice(1).split("\r\n");
    expect(lines[0]).toBe("IndicatorType,Indicator,Description,FirstSeen");
    expect(lines[1]?.startsWith("IPv4,198.51.100.23,")).toBe(true);
    expect(lines[1]?.endsWith(",2026-12-09")).toBe(true);
  });

  it("always uses real values, even when the app is in defanged mode", () => {
    const domain = row({ type: "domain", value: "evil.example.com" });
    const csv = buildSentinelCsv([domain], new Date("2026-12-09T10:00:00Z"));
    expect(csv).toContain("DomainName,evil.example.com,");
    expect(csv).not.toContain("[.]");
  });
});

describe("splunk lookup CSV", () => {
  it("has the three documented columns", () => {
    const lines = buildSplunkLookupCsv(ROWS).slice(1).split("\r\n");
    expect(lines[0]).toBe("indicator,type,description");
    expect(lines[1]?.startsWith("198.51.100.23,ipv4,")).toBe(true);
  });

  it("always uses real values", () => {
    const domain = row({ type: "domain", value: "evil.example.com" });
    expect(buildSplunkLookupCsv([domain])).toContain("evil.example.com,domain,");
    expect(buildSplunkLookupCsv([domain])).not.toContain("[.]");
  });
});

describe("buildJson", () => {
  it("emits the same fields as CSV as valid JSON", () => {
    const parsed = JSON.parse(buildJson(ROWS)) as Array<Record<string, unknown>>;
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toEqual({
      type: "ipv4",
      value: "198.51.100.23",
      value_defanged: "198[.]51[.]100[.]23",
      count: 2,
      first_line: 3,
      tags: "",
      context: "",
    });
  });
});

describe("buildPlainList", () => {
  it("writes one value per line", () => {
    expect(buildPlainList(ROWS, false)).toBe("198.51.100.23\nevil.example.com\nff");
  });

  it("groups with type headers", () => {
    expect(buildPlainList(ROWS, true)).toBe(
      "# IPv4\n198.51.100.23\n\n# Domain\nevil.example.com\n\n# SHA-256\nff",
    );
  });

  it("handles an empty selection", () => {
    expect(buildPlainList([], false)).toBe("");
    expect(buildPlainList([], true)).toBe("");
  });

  it("defangs only when the human switch is on", () => {
    expect(buildPlainList(ROWS, false, true)).toContain("198[.]51[.]100[.]23");
    expect(buildPlainList(ROWS, false, true)).toContain("evil[.]example[.]com");
    expect(buildPlainList(ROWS, false, false)).toContain("198.51.100.23");
  });
});
