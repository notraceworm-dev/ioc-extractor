import { describe, expect, it } from "vitest";
import { countByType, filterIocs, matchesSearch, sortIocs } from "../lib/table";
import type { Ioc } from "../lib/types";

function make(type: Ioc["type"], value: string, line: number, count = 1, tags: string[] = []): Ioc {
  return {
    type,
    value,
    original: value,
    count,
    firstLine: line,
    context: `context for ${value}`,
    tags,
  };
}

const IOCS: Ioc[] = [
  make("sha256", "ffff", 4, 7, ["Port 443"]),
  make("domain", "bbb.example.com", 2, 2),
  make("ipv4", "10.0.0.1", 3, 10, ["Private/Reserved: RFC 1918 private"]),
  make("domain", "aaa.example.org", 1, 1),
  make("cve", "CVE-2024-1234", 5, 1),
];

describe("sortIocs", () => {
  it("sorts by line ascending and descending", () => {
    expect(sortIocs(IOCS, { key: "firstLine", dir: "asc" }).map((i) => i.firstLine)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(sortIocs(IOCS, { key: "firstLine", dir: "desc" }).map((i) => i.firstLine)).toEqual([
      5, 4, 3, 2, 1,
    ]);
  });

  it("sorts by type in canonical order", () => {
    expect(sortIocs(IOCS, { key: "type", dir: "asc" }).map((i) => i.type)).toEqual([
      "ipv4",
      "domain",
      "domain",
      "sha256",
      "cve",
    ]);
  });

  it("sorts by value, count, tags and context", () => {
    expect(sortIocs(IOCS, { key: "value", dir: "asc" })[0]?.value).toBe("10.0.0.1");
    expect(sortIocs(IOCS, { key: "count", dir: "desc" })[0]?.count).toBe(10);
    expect(sortIocs(IOCS, { key: "tags", dir: "asc" })[0]?.tags).toEqual([]);
    expect(sortIocs(IOCS, { key: "context", dir: "asc" })[0]?.value).toBe("10.0.0.1");
  });

  it("does not mutate the input", () => {
    const copy = [...IOCS];
    sortIocs(IOCS, { key: "count", dir: "asc" });
    expect(IOCS).toEqual(copy);
  });
});

describe("matchesSearch", () => {
  const ioc = make("ipv4", "198.51.100.23", 1, 1, ["Documentation"]);

  it("matches value, original, tag, context and type label", () => {
    expect(matchesSearch(ioc, "198.51")).toBe(true);
    expect(matchesSearch(ioc, "documentation")).toBe(true);
    expect(matchesSearch(ioc, "context for")).toBe(true);
    expect(matchesSearch(ioc, "ipv4")).toBe(true);
    expect(matchesSearch(ioc, "  ")).toBe(true);
  });

  it("returns false for a miss", () => {
    expect(matchesSearch(ioc, "zzz")).toBe(false);
  });
});

describe("filterIocs", () => {
  it("filters by type", () => {
    expect(filterIocs(IOCS, { type: "domain", query: "" }).map((i) => i.value)).toEqual([
      "bbb.example.com",
      "aaa.example.org",
    ]);
  });

  it("filters by query", () => {
    expect(filterIocs(IOCS, { type: null, query: "example.org" })).toHaveLength(1);
  });
});

describe("countByType", () => {
  it("counts indicators in canonical type order", () => {
    expect(countByType(IOCS)).toEqual([
      { type: "ipv4", label: "IPv4", count: 1 },
      { type: "domain", label: "Domain", count: 2 },
      { type: "sha256", label: "SHA-256", count: 1 },
      { type: "cve", label: "CVE", count: 1 },
    ]);
  });

  it("returns an empty list for no indicators", () => {
    expect(countByType([])).toEqual([]);
  });
});
