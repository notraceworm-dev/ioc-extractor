import { describe, expect, it } from "vitest";
import {
  DEFAULT_BENIGN_DOMAINS,
  isBenignDomain,
  isBenignIoc,
  normaliseBenignEntry,
  parseBenignList,
  serialiseBenignList,
} from "../lib/benign";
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

describe("normaliseBenignEntry", () => {
  it.each([
    ["  Microsoft.COM ", "microsoft.com"],
    ["https://www.example.com/path", "example.com"],
    ["*.example.org", "example.org"],
    ["example.net.", "example.net"],
    ["www2.example.com", "www2.example.com"],
  ])("%s → %s", (input, expected) => {
    expect(normaliseBenignEntry(input)).toBe(expected);
  });
});

describe("parseBenignList", () => {
  it("splits on newlines, commas and semicolons", () => {
    expect(parseBenignList("microsoft.com, Google.com\nexample.org; https://www.apple.com")).toEqual([
      "microsoft.com",
      "google.com",
      "example.org",
      "apple.com",
    ]);
  });

  it("drops invalid and duplicate entries", () => {
    expect(parseBenignList("not a domain\nexample.com\nexample.com\nlocalhost")).toEqual([
      "example.com",
    ]);
  });

  it("serialises one entry per line", () => {
    expect(serialiseBenignList(["a.com", "b.com"])).toBe("a.com\nb.com");
  });

  it("ships a sensible default list", () => {
    expect(DEFAULT_BENIGN_DOMAINS).toContain("microsoft.com");
    expect(DEFAULT_BENIGN_DOMAINS).toContain("windows.net");
    expect(DEFAULT_BENIGN_DOMAINS).toContain("example.org");
    expect(new Set(DEFAULT_BENIGN_DOMAINS).size).toBe(DEFAULT_BENIGN_DOMAINS.length);
  });
});

describe("isBenignDomain", () => {
  const list = ["microsoft.com", "github.com"];

  it("matches the parent exactly", () => {
    expect(isBenignDomain("microsoft.com", list, false)).toBe(true);
    expect(isBenignDomain("MICROSOFT.COM", list, false)).toBe(true);
  });

  it("only matches subdomains when enabled", () => {
    expect(isBenignDomain("sub.microsoft.com", list, false)).toBe(false);
    expect(isBenignDomain("sub.microsoft.com", list, true)).toBe(true);
    expect(isBenignDomain("notmicrosoft.com", list, true)).toBe(false);
    expect(isBenignDomain("attacker.github.com", list, true)).toBe(true);
  });

  it("returns false for an empty list", () => {
    expect(isBenignDomain("example.com", [], true)).toBe(false);
  });
});

describe("isBenignIoc", () => {
  it("checks domains, URLs and emails", () => {
    const list = ["example.com"];
    expect(isBenignIoc(ioc({ type: "domain", value: "example.com" }), list, false)).toBe(true);
    expect(
      isBenignIoc(ioc({ type: "url", value: "https://example.com/a" }), list, false),
    ).toBe(true);
    expect(
      isBenignIoc(ioc({ type: "email", value: "user@example.com" }), list, false),
    ).toBe(true);
  });

  it("does not apply to other types or malformed values", () => {
    const list = ["example.com"];
    expect(isBenignIoc(ioc({ type: "ipv4", value: "8.8.8.8" }), list, false)).toBe(false);
    expect(isBenignIoc(ioc({ type: "url", value: "https://8.8.8.8/" }), list, false)).toBe(false);
    expect(isBenignIoc(ioc({ type: "url", value: "not a url" }), list, false)).toBe(false);
    expect(isBenignIoc(ioc({ type: "email", value: "no-at-sign" }), list, false)).toBe(false);
  });
});
