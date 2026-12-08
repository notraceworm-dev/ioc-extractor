import { describe, expect, it } from "vitest";
import { applyFilters, type FilterOptions } from "../lib/filters";
import { DEFAULT_BENIGN_DOMAINS } from "../lib/benign";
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

const IOCS: Ioc[] = [
  ioc({ type: "domain", value: "evil.example.com" }),
  ioc({ type: "domain", value: "microsoft.com" }),
  ioc({ type: "domain", value: "login.microsoft.com" }),
  ioc({ type: "ipv4", value: "10.0.0.1", reserved: "RFC 1918 private" }),
  ioc({ type: "ipv4", value: "8.8.8.8" }),
  ioc({ type: "email", value: "user@example.org" }),
];

const base: FilterOptions = {
  hideBenign: true,
  hidePrivate: true,
  benignSubdomains: false,
  benignList: DEFAULT_BENIGN_DOMAINS,
};

describe("applyFilters", () => {
  it("hides benign and reserved indicators into separate buckets", () => {
    const result = applyFilters(IOCS, base);
    expect(result.visible.map((i) => i.value)).toEqual([
      "evil.example.com",
      "login.microsoft.com",
      "8.8.8.8",
    ]);
    expect(result.hiddenBenign.map((i) => i.value)).toEqual(["microsoft.com", "user@example.org"]);
    expect(result.hiddenPrivate.map((i) => i.value)).toEqual(["10.0.0.1"]);
  });

  it("treats subdomains as benign only when enabled", () => {
    const result = applyFilters(IOCS, { ...base, benignSubdomains: true });
    expect(result.hiddenBenign.map((i) => i.value)).toContain("login.microsoft.com");
  });

  it("returns everything when both filters are off", () => {
    const result = applyFilters(IOCS, { ...base, hideBenign: false, hidePrivate: false });
    expect(result.visible).toHaveLength(IOCS.length);
    expect(result.hiddenBenign).toHaveLength(0);
    expect(result.hiddenPrivate).toHaveLength(0);
  });

  it("counts a benign and reserved indicator once (benign wins)", () => {
    const result = applyFilters(
      [ioc({ type: "domain", value: "10.0.0.1", reserved: "RFC 1918 private" })],
      { ...base, benignList: ["10.0.0.1"] },
    );
    expect(result.hiddenBenign).toHaveLength(1);
    expect(result.hiddenPrivate).toHaveLength(0);
    expect(result.visible).toHaveLength(0);
  });
});
