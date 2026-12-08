import { describe, expect, it } from "vitest";
import { extractIndicators, mergeRawMatches } from "../lib/extract";
import { refang } from "../lib/refang";
import type { RawMatch } from "../lib/types";

describe("mergeRawMatches", () => {
  it("deduplicates by value and counts distinct occurrences", () => {
    const input = "1.2.3.4\nsee 1.2.3.4 again";
    const raw: RawMatch[] = [
      { type: "ipv4", value: "1.2.3.4", start: 0, end: 7 },
      { type: "ipv4", value: "1.2.3.4", start: 12, end: 19 },
    ];
    const iocs = mergeRawMatches(input, refang(input), raw);
    expect(iocs).toHaveLength(1);
    expect(iocs[0]).toMatchObject({
      type: "ipv4",
      value: "1.2.3.4",
      count: 2,
      firstLine: 1,
      original: "1.2.3.4",
    });
    expect(iocs[0]?.context).toContain("1.2.3.4");
  });

  it("does not double-count two matches at the same offset", () => {
    const input = "198.51.100.9";
    const raw: RawMatch[] = [
      { type: "ipv4", value: "198.51.100.9", start: 0, end: 12 },
      { type: "ipv4", value: "198.51.100.9", start: 0, end: 12, port: 443 },
    ];
    const iocs = mergeRawMatches(input, refang(input), raw);
    expect(iocs[0]?.count).toBe(1);
    expect(iocs[0]?.tags).toContain("Port 443");
  });

  it("keeps the original defanged text and maps line numbers", () => {
    const input = "first\nhxxps://evil[.]example[.]com/x";
    const ref = refang(input);
    const start = ref.text.indexOf("https://");
    const end = start + "https://evil.example.com/x".length;
    const raw: RawMatch[] = [
      { type: "url", value: "https://evil.example.com/x", start, end },
    ];
    const iocs = mergeRawMatches(input, ref, raw);
    expect(iocs[0]?.original).toBe("hxxps://evil[.]example[.]com/x");
    expect(iocs[0]?.firstLine).toBe(2);
  });

  it("merges tags and reservation reasons", () => {
    const input = "10.0.0.1 10.0.0.1";
    const raw: RawMatch[] = [
      { type: "ipv4", value: "10.0.0.1", start: 0, end: 8, reserved: "RFC 1918 private" },
      { type: "ipv4", value: "10.0.0.1", start: 9, end: 17, port: 22 },
    ];
    const iocs = mergeRawMatches(input, refang(input), raw);
    expect(iocs[0]?.reserved).toBe("RFC 1918 private");
    expect(iocs[0]?.tags).toEqual(
      expect.arrayContaining(["Private/Reserved: RFC 1918 private", "Port 22"]),
    );
  });

  it("ignores zero-length spans", () => {
    const input = "abc";
    const raw: RawMatch[] = [{ type: "domain", value: "x", start: 1, end: 1 }];
    expect(mergeRawMatches(input, refang(input), raw)).toEqual([]);
  });
});

describe("extractIndicators", () => {
  const sample = [
    "Report: hxxps://login[.]evil-example[.]com/path?x=1",
    "C2 198[.]51[.]100[.]23:8443 and 2001:db8::5",
    "Mail analyst@evil-example.com, hash 9f2c1d7e4b8a6c0d3e5f7a9b1c2d4e6f8a0b1c3d5e7f9a0b2c4d6e8f0a1b3c5d",
    'File "update.ps1" was executed; HKLM\\Software\\Run\\X; CVE-2024-1234; T1566',
    "Wallet 1ContosoRansom7xQ2mZ9vK4pL8nT3wYb",
  ].join("\n");

  it("finds every type and preserves original text", () => {
    const iocs = extractIndicators(sample);
    const byType = (type: string) => iocs.filter((i) => i.type === type);
    expect(byType("url")[0]?.value).toBe("https://login.evil-example.com/path?x=1");
    expect(byType("url")[0]?.original).toContain("hxxps://login[.]evil-example[.]com");
    expect(byType("ipv4")[0]?.value).toBe("198.51.100.23");
    expect(byType("ipv4")[0]?.port).toBe(8443);
    expect(byType("ipv6")[0]?.value).toBe("2001:db8::5");
    expect(byType("email")[0]?.value).toBe("analyst@evil-example.com");
    expect(byType("sha256")).toHaveLength(1);
    expect(byType("filename")[0]?.value).toBe("update.ps1");
    expect(byType("registry")[0]?.value).toContain("HKEY_LOCAL_MACHINE");
    expect(byType("cve")[0]?.value).toBe("CVE-2024-1234");
    expect(byType("attack")[0]?.value).toBe("T1566");
    expect(byType("bitcoin")[0]?.value).toBe("1ContosoRansom7xQ2mZ9vK4pL8nT3wYb");
  });

  it("adds hosts from URLs and emails by default", () => {
    const domains = extractIndicators(sample)
      .filter((i) => i.type === "domain")
      .map((i) => i.value);
    expect(domains).toContain("login.evil-example.com");
    expect(domains).toContain("evil-example.com");
  });

  it("can suppress host extraction", () => {
    const iocs = extractIndicators(sample, { extractHosts: false });
    expect(iocs.filter((i) => i.type === "domain")).toEqual([]);
    expect(iocs.some((i) => i.type === "url")).toBe(true);
  });

  it("does not duplicate an IP that is also a URL host", () => {
    const iocs = extractIndicators("http://198.51.100.7:8080/x");
    const ips = iocs.filter((i) => i.type === "ipv4");
    expect(ips).toHaveLength(1);
    expect(ips[0]?.count).toBe(1);
    expect(ips[0]?.port).toBe(8080);
  });

  it("removes the host IP when host extraction is off", () => {
    const iocs = extractIndicators("http://198.51.100.7:8080/x", { extractHosts: false });
    expect(iocs.filter((i) => i.type === "ipv4")).toEqual([]);
  });

  it("sorts results by first occurrence", () => {
    const iocs = extractIndicators("9.9.9.9\n1.1.1.1\n5.5.5.5");
    expect(iocs.map((i) => i.firstLine)).toEqual([1, 2, 3]);
  });

  it("reports progress from start to finish", () => {
    const progress: number[] = [];
    extractIndicators("1.2.3.4", { extractHosts: true }, (percent) => progress.push(percent));
    expect(progress[0]).toBe(2);
    expect(progress.at(-1)).toBe(100);
    expect(progress.every((p, index) => index === 0 || p >= (progress[index - 1] ?? 0))).toBe(true);
  });

  it("returns an empty list for blank input", () => {
    expect(extractIndicators("   \n\t ")).toEqual([]);
  });
});

describe("schemeless URLs and path segments", () => {
  const text = [
    "C2 45.155.205.233 and hxxps://evil[.]example-bad[.]org/x.php",
    "Exfil to files.blob.core.windows.net/exfil/data.zip",
    "from billing[@]fabrikam-invoices[.]com",
  ].join("\n");

  it("reports a schemeless host/path as a URL, its host as a domain and its path file as a file name", () => {
    const iocs = extractIndicators(text);
    const values = (type: string) => iocs.filter((i) => i.type === type).map((i) => i.value);

    expect(values("url")).toEqual(
      expect.arrayContaining([
        "https://evil.example-bad.org/x.php",
        "files.blob.core.windows.net/exfil/data.zip",
      ]),
    );
    expect(values("domain")).toEqual(
      expect.arrayContaining(["evil.example-bad.org", "files.blob.core.windows.net", "fabrikam-invoices.com"]),
    );
    expect(values("domain")).not.toContain("data.zip");
    expect(values("filename")).toEqual(["data.zip"]);
    expect(values("email")).toEqual(["billing@fabrikam-invoices.com"]);
    expect(values("ipv4")).toEqual(["45.155.205.233"]);
  });

  it("does not report a file name inside a full URL path as a domain", () => {
    const iocs = extractIndicators("see https://x.example.org/a/b/readme.md");
    const domains = iocs.filter((i) => i.type === "domain").map((i) => i.value);
    expect(domains).toEqual(["x.example.org"]);
    expect(domains).not.toContain("readme.md");
  });

  it("handles example.com/download/setup.exe as URL, domain and file name", () => {
    const iocs = extractIndicators("example.com/download/setup.exe");
    expect(iocs.map((i) => `${i.type}:${i.value}`).sort()).toEqual([
      "domain:example.com",
      "filename:setup.exe",
      "url:example.com/download/setup.exe",
    ]);
  });
});
