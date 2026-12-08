import { describe, expect, it } from "vitest";
import {
  classifyIpv6,
  expandIpv6,
  extractIpv6,
  isValidIpv6,
} from "../lib/ipv6";

describe("expandIpv6", () => {
  it("expands the full form", () => {
    expect(expandIpv6("2001:0db8:0000:0000:0000:0000:0000:0001")).toEqual([
      0x2001, 0x0db8, 0, 0, 0, 0, 0, 1,
    ]);
  });

  it("expands compressed forms", () => {
    expect(expandIpv6("2001:db8::1")).toEqual([0x2001, 0x0db8, 0, 0, 0, 0, 0, 1]);
    expect(expandIpv6("::1")).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
    expect(expandIpv6("::")).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(expandIpv6("fe80::")).toEqual([0xfe80, 0, 0, 0, 0, 0, 0, 0]);
  });

  it.each([
    "1:2:3:4:5:6:7",
    "1:2:3:4:5:6:7:8:9",
    "1::2::3",
    "gggg::1",
    "12345::1",
    "12:30:45",
    "aa:bb:cc:dd:ee:ff",
    "1.2.3.4",
    "",
    "::ffff:192.0.2.1",
  ])("rejects %s", (value) => {
    expect(isValidIpv6(value)).toBe(false);
  });

  it("accepts a 7-group form around ::", () => {
    expect(isValidIpv6("1:2:3:4:5:6:7::")).toBe(true);
  });
});

describe("classifyIpv6", () => {
  it.each([
    ["::", "Unspecified (::)"],
    ["::1", "Loopback (::1)"],
    ["fe80::1", "Link-local (fe80::/10)"],
    ["febf::1", "Link-local (fe80::/10)"],
    ["fc00::1", "Unique local (fc00::/7)"],
    ["fd12::1", "Unique local (fc00::/7)"],
    ["2001:db8::42", "Documentation (2001:db8::/32)"],
    ["ff02::1", "Multicast (ff00::/8)"],
    ["2606:4700::1111", undefined],
  ])("%s → %s", (value, expected) => {
    expect(classifyIpv6(value)).toBe(expected);
  });

  it("returns undefined for invalid input", () => {
    expect(classifyIpv6("not-an-address")).toBeUndefined();
  });
});

describe("extractIpv6", () => {
  it("extracts full and compressed addresses", () => {
    const matches = extractIpv6("A 2001:db8::42 and 2606:4700:4700::1111 plus ::1");
    expect(matches.map((m) => m.value)).toEqual([
      "2001:db8::42",
      "2606:4700:4700::1111",
      "::1",
    ]);
  });

  it("ignores timestamps and MAC addresses", () => {
    const text = "At 12:30:45 the NIC aa:bb:cc:dd:ee:ff reported in.";
    expect(extractIpv6(text)).toEqual([]);
  });

  it("does not match inside longer words", () => {
    expect(extractIpv6("x2001:db8::1y")).toEqual([]);
  });

  it("finds an IPv6 host inside a bracketed URL", () => {
    const matches = extractIpv6("http://[2001:db8::1]:8080/path");
    expect(matches.map((m) => m.value)).toEqual(["2001:db8::1"]);
  });
});
