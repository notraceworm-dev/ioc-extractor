import { describe, expect, it } from "vitest";
import { displayValue, formatUtc, groupByType, toExportRows } from "../lib/exports/common";
import type { Ioc } from "../lib/types";

function make(partial: Partial<Ioc> & Pick<Ioc, "type" | "value">): Ioc {
  return {
    original: partial.value,
    count: 1,
    firstLine: 1,
    context: "",
    tags: [],
    ...partial,
  };
}

describe("toExportRows", () => {
  const iocs = [
    make({ type: "domain", value: "evil.example.com", tags: ["Possible file name"], count: 3, firstLine: 4 }),
    make({ type: "url", value: "https://evil.example.com/x" }),
  ];

  it("always keeps the real value and adds the defanged form", () => {
    const rows = toExportRows(iocs);
    expect(rows[0]).toMatchObject({
      type: "domain",
      label: "Domain",
      value: "evil.example.com",
      valueDefanged: "evil[.]example[.]com",
      count: 3,
      firstLine: 4,
      tags: "Possible file name",
    });
    expect(rows[1]?.value).toBe("https://evil.example.com/x");
    expect(rows[1]?.valueDefanged).toBe("hxxps://evil[.]example[.]com/x");
  });

  it("honours the defang switch only for human-facing display", () => {
    const rows = toExportRows(iocs);
    expect(displayValue(rows[0] as (typeof rows)[number], true)).toBe("evil[.]example[.]com");
    expect(displayValue(rows[0] as (typeof rows)[number], false)).toBe("evil.example.com");
  });
});

describe("formatUtc", () => {
  it("states the time zone explicitly", () => {
    expect(formatUtc(new Date("2026-12-09T10:15:00Z"))).toBe("2026-12-09 10:15 UTC");
  });
});

describe("groupByType", () => {
  it("groups in canonical type order and omits absent types", () => {
    const rows = toExportRows([
      make({ type: "sha256", value: "ff" }),
      make({ type: "domain", value: "a.example.com" }),
      make({ type: "domain", value: "b.example.com" }),
    ]);
    const groups = groupByType(rows);
    expect(groups.map((g) => g.type)).toEqual(["domain", "sha256"]);
    expect(groups[0]?.rows).toHaveLength(2);
  });
});
