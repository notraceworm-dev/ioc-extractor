import { describe, expect, it } from "vitest";
import { isPlausibleCveYear, extractCves } from "../lib/cve";

describe("extractCves", () => {
  it("extracts and uppercases CVEs", () => {
    const matches = extractCves("Fixed in cve-2026-12345 and CVE-2021-44228.", 2026);
    expect(matches.map((m) => m.value)).toEqual(["CVE-2026-12345", "CVE-2021-44228"]);
  });

  it("rejects implausible years", () => {
    expect(extractCves("CVE-1998-1000 CVE-2028-1000", 2026)).toEqual([]);
    expect(extractCves("CVE-2027-1000", 2026)[0]?.value).toBe("CVE-2027-1000");
  });

  it("requires at least four digits in the serial", () => {
    expect(extractCves("CVE-2024-123", 2026)).toEqual([]);
  });

  it("does not match inside a longer ID", () => {
    expect(extractCves("XCVE-2024-1234", 2026)).toEqual([]);
    expect(extractCves("CVE-2024-1234567890", 2026)).toHaveLength(1);
  });

  it("validates year bounds", () => {
    expect(isPlausibleCveYear(1999, 2026)).toBe(true);
    expect(isPlausibleCveYear(2027, 2026)).toBe(true);
    expect(isPlausibleCveYear(2028, 2026)).toBe(false);
    expect(isPlausibleCveYear(1998, 2026)).toBe(false);
  });
});
