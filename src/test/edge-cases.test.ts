import { describe, expect, it } from "vitest";
import { expandIpv6, extractIpv6 } from "../lib/ipv6";
import { extractDomains, fileTagForDomain, hasKnownTld, isValidDomain } from "../lib/domain";
import { extractUrls, parseUrl } from "../lib/url";
import { refang, toOriginalOffset } from "../lib/refang";
import { extractHashes } from "../lib/hashes";
import { extractBitcoinAddresses, isValidBitcoinAddress } from "../lib/bitcoin";
import { extractFilenames } from "../lib/filename";
import { extractRegistryKeys, normaliseRegistryKey } from "../lib/registry";
import { makeContext } from "../lib/text";
import { stixPattern } from "../lib/exports/stix";
import { lookbackLabel } from "../lib/filters";
import { extractCves } from "../lib/cve";
import { isValidEmail } from "../lib/email";
import type { IocType } from "../lib/types";

describe("domain edge cases", () => {
  it("recognises file words before and execution verbs after", () => {
    expect(fileTagForDomain("x.zip", "dropped ", " payload")).toBe("file");
    expect(fileTagForDomain("x.zip", "payload: ", "opened")).toBe("file");
    expect(fileTagForDomain("x.zip", "archive ", "")).toBe("file");
    expect(fileTagForDomain("x.zip", "download ", "")).toBe("file");
    expect(fileTagForDomain("x.zip", "attachments ", "")).toBe("file");
    expect(fileTagForDomain("x.zip", "unrelated ", "unrelated")).toBe("ambiguous");
    expect(fileTagForDomain("x.one", "the file ", "")).toBe("file");
  });

  it("rejects overlong labels and names", () => {
    expect(isValidDomain(`${"a".repeat(64)}.com`)).toBe(false);
    expect(isValidDomain(Array.from({ length: 30 }, () => "abcdefgh").join(".") + ".com")).toBe(
      false,
    );
  });

  it("handles a bare TLD and default options", () => {
    expect(hasKnownTld("com")).toBe(true);
    expect(extractDomains("go to example.com")).toHaveLength(1);
  });
});

describe("url edge cases", () => {
  it("strips an unmatched closing brace", () => {
    expect(parseUrl("https://example.com/x}")?.value).toBe("https://example.com/x");
  });

  it("accepts a bracketed IPv6 host without a port", () => {
    const parsed = parseUrl("http://[2001:db8::1]/x");
    expect(parsed?.port).toBeUndefined();
    expect(parsed?.value).toBe("http://[2001:db8::1]/x");
  });

  it("rejects junk after the closing bracket and unterminated brackets", () => {
    expect(parseUrl("http://[2001:db8::1]x/y")).toBeNull();
    expect(parseUrl("http://[2001:db8::1")).toBeNull();
  });
});

describe("bitcoin edge cases", () => {
  it("rejects mixed-case bech32 and bad characters", () => {
    const mixed = `bc1${"q".repeat(38)}B`;
    expect(isValidBitcoinAddress(mixed)).toBe(false);
    expect(isValidBitcoinAddress(`1${"0".repeat(26)}`)).toBe(false);
    expect(extractBitcoinAddresses("")).toEqual([]);
  });
});

describe("filename edge cases", () => {
  it("processes a mixture of collision and real file names", () => {
    expect(extractFilenames("open invoice.zip and run update.ps1").map((m) => m.value)).toEqual([
      "update.ps1",
    ]);
    expect(extractFilenames("open INVOICE.ZIP")).toEqual([]);
  });
});

describe("ipv6 edge cases", () => {
  it("handles full, overlong and malformed forms", () => {
    expect(expandIpv6("1:2:3:4:5:6:7:8")).toHaveLength(8);
    expect(expandIpv6(`${"1".repeat(46)}::1`)).toBeNull();
    expect(expandIpv6("::1::")).toBeNull();
    expect(expandIpv6("1:2:3:4:5:6:7:8::")).toBeNull();
    expect(expandIpv6("")).toBeNull();
    expect(extractIpv6("")).toEqual([]);
  });
});

describe("registry edge cases", () => {
  it("uppercases an unknown hive and ignores a lone hive", () => {
    expect(normaliseRegistryKey("FooBar\\X")).toBe("FOOBAR\\X");
    expect(extractRegistryKeys("HKLM\\ only")).toEqual([]);
  });
});

describe("context edge cases", () => {
  it("keeps a very long match intact", () => {
    const needle = "z".repeat(200);
    const context = makeContext(needle, 0, 200, 40);
    expect(context).toContain(needle);
  });
});

describe("stix edge cases", () => {
  it("throws for an unmapped type", () => {
    expect(() => stixPattern("unknown" as IocType, "x")).toThrow(/No STIX pattern/);
  });
});

describe("misc edge cases", () => {
  it("labels lookbacks", () => {
    expect(lookbackLabel(1)).toBe("1 day");
    expect(lookbackLabel(30)).toBe("30 days");
  });

  it("uses the current year by default for CVEs", () => {
    expect(extractCves("CVE-2024-1234")).toHaveLength(1);
  });

  it("rejects overlong email local parts", () => {
    expect(isValidEmail(`${"a".repeat(65)}@example.com`)).toBe(false);
    expect(isValidEmail(`${"a".repeat(64)}@example.com`)).toBe(true);
  });

  it("ignores a registry key whose path ends in a backslash", () => {
    expect(extractRegistryKeys("HKLM\\Software\\X\\")).toEqual([]);
  });

  it("rejects an invalid bracketed port and non-URL candidates", () => {
    expect(parseUrl("http://[2001:db8::1]:99999/")).toBeNull();
    expect(extractUrls("http:// and ftp://bad host").matches).toEqual([]);
  });

  it("keeps balanced braces and maps offsets with no replacements", () => {
    expect(parseUrl("https://example.com/x{y}")?.value).toBe("https://example.com/x{y}");
    const plain = refang("no replacements here");
    expect(toOriginalOffset(plain, 5)).toBe(5);
    expect(toOriginalOffset(plain, 999)).toBe(999);
  });

  it("recognises a UUID label in upper case", () => {
    expect(extractHashes(`UUID: ${"a".repeat(32)}`)).toEqual([]);
  });

  it("skips legacy-looking strings with excluded base58 characters", () => {
    expect(extractBitcoinAddresses("1aaaaaaaaaaaaaaaaaaaaaaaaaa0")).toEqual([]);
  });
});
