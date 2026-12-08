import { describe, expect, it } from "vitest";
import { groupByType, toExportRows } from "../lib/exports/common";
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

  it("produces defanged rows when requested", () => {
    const rows = toExportRows(iocs, true);
    expect(rows[0]).toMatchObject({
      type: "domain",
      label: "Domain",
      value: "evil[.]example[.]com",
      count: 3,
      firstLine: 4,
      tags: "Possible file name",
    });
    expect(rows[1]?.value).toBe("hxxps://evil[.]example[.]com/x");
  });

  it("produces refanged rows when requested", () => {
    expect(toExportRows(iocs, false)[0]?.value).toBe("evil.example.com");
  });
});

describe("groupByType", () => {
  it("groups in canonical type order and omits absent types", () => {
    const rows = toExportRows(
      [
        make({ type: "sha256", value: "ff" }),
        make({ type: "domain", value: "a.example.com" }),
        make({ type: "domain", value: "b.example.com" }),
      ],
      false,
    );
    const groups = groupByType(rows);
    expect(groups.map((g) => g.type)).toEqual(["domain", "sha256"]);
    expect(groups[0]?.rows).toHaveLength(2);
  });
});
