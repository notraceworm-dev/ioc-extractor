import { describe, expect, it } from "vitest";
import {
  classifyIpv4,
  extractIpv4,
  ipv4ToNumber,
  isValidIpv4,
} from "../lib/ipv4";

describe("isValidIpv4", () => {
  it.each(["0.0.0.0", "1.2.3.4", "255.255.255.255", "192.168.1.1", "10.0.0.1"])(
    "accepts %s",
    (value) => expect(isValidIpv4(value)).toBe(true),
  );

  it.each(["256.1.1.1", "1.2.3", "1.2.3.4.5", "01.2.3.4", "1.2.3.-1", "a.b.c.d", "10.0.19045.1234"])(
    "rejects %s",
    (value) => expect(isValidIpv4(value)).toBe(false),
  );
});

describe("classifyIpv4", () => {
  it.each([
    ["0.0.0.0", "Reserved (0.0.0.0/8)"],
    ["10.1.2.3", "RFC 1918 private"],
    ["100.64.0.1", "CGNAT (100.64.0.0/10)"],
    ["100.128.0.1", undefined],
    ["127.0.0.1", "Loopback (127.0.0.0/8)"],
    ["169.254.10.10", "Link-local (169.254.0.0/16)"],
    ["172.16.0.9", "RFC 1918 private"],
    ["172.32.0.9", undefined],
    ["192.0.0.8", "IETF protocol assignments (192.0.0.0/24)"],
    ["192.0.2.55", "Documentation (192.0.2.0/24)"],
    ["192.168.1.1", "RFC 1918 private"],
    ["198.18.0.1", "Benchmarking (198.18.0.0/15)"],
    ["198.19.1.1", "Benchmarking (198.18.0.0/15)"],
    ["198.51.100.9", "Documentation (198.51.100.0/24)"],
    ["203.0.113.9", "Documentation (203.0.113.0/24)"],
    ["224.0.0.251", "Multicast (224.0.0.0/4)"],
    ["255.255.255.255", "Broadcast"],
    ["240.0.0.1", "Reserved (240.0.0.0/4)"],
    ["8.8.8.8", undefined],
  ])("%s → %s", (value, expected) => {
    expect(classifyIpv4(value)).toBe(expected);
  });

  it("returns undefined for an invalid address", () => {
    expect(classifyIpv4("999.1.1.1")).toBeUndefined();
  });
});

describe("extractIpv4", () => {
  it("extracts addresses with an optional port", () => {
    const matches = extractIpv4("connect 198.51.100.23:8443 and 203.0.113.5");
    expect(matches.map((m) => [m.value, m.port])).toEqual([
      ["198.51.100.23", 8443],
      ["203.0.113.5", undefined],
    ]);
    expect(matches[0]?.reserved).toBe("Documentation (198.51.100.0/24)");
  });

  it("rejects longer dotted numbers and embedded matches", () => {
    const text = "10.0.19045.1234 1.2.3.4.5 1.2.3.4567";
    expect(extractIpv4(text)).toEqual([]);
  });

  it("does not treat a sentence-ending dot as part of the IP", () => {
    const matches = extractIpv4("The host is 8.8.4.4. Next sentence.");
    expect(matches.map((m) => m.value)).toEqual(["8.8.4.4"]);
  });

  it("ignores out-of-range ports but keeps the address", () => {
    const matches = extractIpv4("8.8.8.8:99999");
    expect(matches[0]?.value).toBe("8.8.8.8");
    expect(matches[0]?.port).toBeUndefined();
  });

  it("computes numeric values", () => {
    expect(ipv4ToNumber("0.0.0.0")).toBe(0);
    expect(ipv4ToNumber("255.255.255.255")).toBe(4294967295);
    expect(ipv4ToNumber("1.2.3.4")).toBe(16909060);
  });
});
