import { describe, expect, it } from "vitest";
import { lookupLinks } from "../lib/lookup";

describe("lookupLinks", () => {
  it("links IPs to VirusTotal, AbuseIPDB and Shodan", () => {
    const links = lookupLinks("ipv4", "198.51.100.23");
    expect(links.map((l) => l.label)).toEqual(["VirusTotal", "AbuseIPDB", "Shodan"]);
    expect(links[0]?.url).toBe("https://www.virustotal.com/gui/ip-address/198.51.100.23");
    expect(links[1]?.url).toBe("https://www.abuseipdb.com/check/198.51.100.23");
    expect(links[2]?.url).toBe("https://www.shodan.io/host/198.51.100.23");
  });

  it("links domains to VirusTotal and URLscan with an encoded search", () => {
    const links = lookupLinks("domain", "evil.example.com");
    expect(links[0]?.url).toBe("https://www.virustotal.com/gui/domain/evil.example.com");
    expect(links[1]?.url).toBe(
      "https://urlscan.io/search/#domain%3Aevil.example.com",
    );
  });

  it("encodes URLs in lookup targets", () => {
    const links = lookupLinks("url", "https://evil.example.com/a b?x=1&y=2");
    expect(links[0]?.url).toBe(
      "https://www.virustotal.com/gui/search/https%3A%2F%2Fevil.example.com%2Fa%20b%3Fx%3D1%26y%3D2",
    );
    expect(links[1]?.url).toContain("urlscan.io/search/#https%3A%2F%2F");
  });

  it("links hashes to VirusTotal and MalwareBazaar", () => {
    const links = lookupLinks("sha256", "a".repeat(64));
    expect(links[0]?.url).toBe(`https://www.virustotal.com/gui/file/${"a".repeat(64)}`);
    expect(links[1]?.url).toBe(`https://bazaar.abuse.ch/sample/${"a".repeat(64)}/`);
  });

  it("links CVEs to NVD", () => {
    expect(lookupLinks("cve", "CVE-2024-1234")[0]?.url).toBe(
      "https://nvd.nist.gov/vuln/detail/CVE-2024-1234",
    );
  });

  it("builds ATT&CK technique and sub-technique pages", () => {
    expect(lookupLinks("attack", "T1566")[0]?.url).toBe("https://attack.mitre.org/techniques/T1566/");
    expect(lookupLinks("attack", "T1566.001")[0]?.url).toBe(
      "https://attack.mitre.org/techniques/T1566/001/",
    );
  });

  it("has no links for types without a listed service", () => {
    expect(lookupLinks("email", "user@example.com")).toEqual([]);
    expect(lookupLinks("filename", "update.ps1")).toEqual([]);
    expect(lookupLinks("registry", "HKLM\\Software\\X")).toEqual([]);
    expect(lookupLinks("bitcoin", "1Abc")).toEqual([]);
  });
});
