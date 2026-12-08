import { describe, expect, it } from "vitest";
import noise from "./fixtures/noise.txt?raw";
import proofpoint from "./fixtures/proofpoint-alert.txt?raw";
import firewall from "./fixtures/firewall.log?raw";
import report from "./fixtures/threat-report.txt?raw";
import { extractIndicators } from "../lib/extract";
import { applyFilters } from "../lib/filters";
import { DEFAULT_BENIGN_DOMAINS } from "../lib/benign";
import type { Ioc, IocType } from "../lib/types";

const MD5 = "4a1f9c3e7b2d8065af4c1e9b7d2f6a83";
const SHA1 = "c1a2b3d4e5f60718293a4b5c6d7e8f9012345678";
const SHA256 = "9f2c1d7e4b8a6c0d3e5f7a9b1c2d4e6f8a0b1c3d5e7f9a0b2c4d6e8f0a1b3c5d";

function valuesOfType(iocs: readonly Ioc[], type: IocType): string[] {
  return iocs
    .filter((ioc) => ioc.type === type)
    .map((ioc) => ioc.value)
    .sort();
}

function expectExactTypes(iocs: readonly Ioc[]): void {
  const types = [...new Set(iocs.map((ioc) => ioc.type))].sort();
  expect(types).toEqual(
    ["attack", "bitcoin", "cve", "domain", "email", "filename", "ipv4", "ipv6", "md5", "registry", "sha1", "sha256", "url"].sort(),
  );
}

describe("threat-report.txt", () => {
  const iocs = extractIndicators(report);

  it("finds the exact expected indicator set", () => {
    expect(valuesOfType(iocs, "domain")).toEqual(
      [
        "cdn-update.example.org",
        "example.net",
        "example.org",
        "login-microsoftonline.example.net",
        "microsoft.com",
        "payments.example.com",
        "readme.md",
      ].sort(),
    );
    expect(valuesOfType(iocs, "email")).toEqual(
      ["accounts-payable@example.org", "m.santos@example.net"].sort(),
    );
    expect(valuesOfType(iocs, "url")).toEqual(
      [
        "http://cdn-update.example.org/packages/Invoice_2026.iso",
        "https://login-microsoftonline.example.net/common/oauth2/authorize?client_id=contoso-retail",
        "https://payments.example.com/session/verify?token=8f2c",
      ].sort(),
    );
    expect(valuesOfType(iocs, "ipv4")).toEqual(
      ["10.20.30.15", "192.168.10.8", "198.51.100.23", "203.0.113.77"].sort(),
    );
    expect(valuesOfType(iocs, "ipv6")).toEqual(["2001:db8::42"]);
    expect(valuesOfType(iocs, "md5")).toEqual([MD5]);
    expect(valuesOfType(iocs, "sha1")).toEqual([SHA1]);
    expect(valuesOfType(iocs, "sha256")).toEqual([SHA256]);
    expect(valuesOfType(iocs, "cve")).toEqual(["CVE-2026-21445"]);
    expect(valuesOfType(iocs, "attack")).toEqual(
      ["T1059.001", "T1204.002", "T1486", "T1566.001"].sort(),
    );
    expect(valuesOfType(iocs, "filename")).toEqual(
      ["ContosoSync.dll", "Invoice_2026.iso", "locker.exe", "update.ps1"].sort(),
    );
    expect(valuesOfType(iocs, "registry")).toEqual([
      "HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows\\CurrentVersion\\Run\\ContosoSync",
    ]);
    expect(valuesOfType(iocs, "bitcoin")).toEqual(
      ["1ContosoRansom7xQ2mZ9vK4pL8nT3wYb", "bc1qpzry9x8gf2tvdw0s3jn54khce6mua7lqpzry9x"].sort(),
    );
    expect(valuesOfType(iocs, "cve")).toHaveLength(1);
  });

  it("has no unexpected types or values", () => {
    expectExactTypes(iocs);
    expect(iocs).toHaveLength(32);
  });

  it("counts repeated CVEs and keeps the first line", () => {
    const cve = iocs.find((ioc) => ioc.value === "CVE-2026-21445");
    expect(cve?.count).toBe(2);
    expect(cve?.firstLine).toBe(35);
  });

  it("tags reserved addresses and the port", () => {
    const ip = iocs.find((ioc) => ioc.value === "198.51.100.23");
    expect(ip?.port).toBe(8443);
    expect(ip?.tags).toEqual(
      expect.arrayContaining(["Private/Reserved: Documentation (198.51.100.0/24)", "Port 8443"]),
    );
  });

  it("ignores version strings, timestamps, GUIDs and 1.2.3.4.5", () => {
    const flat = iocs.map((ioc) => ioc.value.toLowerCase()).join(" ");
    expect(flat).not.toContain("19045");
    expect(flat).not.toContain("b6f4f0a2");
    expect(flat).not.toContain("1.2.3.4.5");
    expect(flat).not.toContain("12:30:45");
    expect(flat).not.toContain("invoice.pdf");
  });

  it("hides benign and private indicators by default", () => {
    const filtered = applyFilters(iocs, {
      hideBenign: true,
      hidePrivate: true,
      benignSubdomains: false,
      benignList: DEFAULT_BENIGN_DOMAINS,
    });
    expect(filtered.hiddenPrivate).toHaveLength(5);
    expect(filtered.hiddenBenign.map((ioc) => ioc.value).sort()).toEqual([
      "accounts-payable@example.org",
      "example.net",
      "example.org",
      "m.santos@example.net",
      "microsoft.com",
    ]);
    expect(filtered.visible).toHaveLength(22);
  });

  it("keeps look-alike subdomains visible with the subdomain setting off", () => {
    const filtered = applyFilters(iocs, {
      hideBenign: true,
      hidePrivate: false,
      benignSubdomains: false,
      benignList: DEFAULT_BENIGN_DOMAINS,
    });
    expect(filtered.visible.map((ioc) => ioc.value)).toContain("login-microsoftonline.example.net");
  });
});

describe("proofpoint-alert.txt", () => {
  const iocs = extractIndicators(proofpoint);

  it("finds sender, recipient, threat URL and attachment hashes", () => {
    expect(valuesOfType(iocs, "email")).toEqual(
      ["invoice@example-billing.net", "k.ito@example.com"].sort(),
    );
    expect(valuesOfType(iocs, "domain")).toEqual(
      ["example-billing.net", "example.com", "secure-payments.example-billing.net"].sort(),
    );
    expect(valuesOfType(iocs, "url")).toEqual([
      "https://secure-payments.example-billing.net/confirm?id=88213",
    ]);
    expect(valuesOfType(iocs, "filename")).toEqual(["Payment_Confirmation_2026.zip"]);
    expect(valuesOfType(iocs, "sha256")).toEqual([
      "6b1f4d8a2c9e7f3b5d1a8c6e4f2b9d7a3c1e5f8b6d4a2c9e7f1b3d5a8c6e4f2b",
    ]);
    expect(valuesOfType(iocs, "md5")).toEqual(["0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f"]);
    expect(iocs).toHaveLength(9);
  });
});

describe("firewall.log", () => {
  const iocs = extractIndicators(firewall);

  it("extracts exactly the nine addresses with correct counts", () => {
    expect(valuesOfType(iocs, "ipv4")).toEqual(
      [
        "10.0.0.5",
        "10.20.30.15",
        "10.20.30.16",
        "10.20.40.21",
        "172.16.5.9",
        "192.0.2.77",
        "192.168.10.8",
        "198.51.100.23",
        "203.0.113.44",
      ].sort(),
    );
    const counts = Object.fromEntries(iocs.map((ioc) => [ioc.value, ioc.count]));
    expect(counts).toEqual({
      "10.20.30.15": 34,
      "10.20.30.16": 34,
      "10.20.40.21": 33,
      "172.16.5.9": 33,
      "192.168.10.8": 33,
      "10.0.0.5": 33,
      "198.51.100.23": 67,
      "203.0.113.44": 67,
      "192.0.2.77": 66,
    });
    expect(iocs).toHaveLength(9);
  });

  it("is entirely hidden by the private/reserved filter", () => {
    const filtered = applyFilters(iocs, {
      hideBenign: true,
      hidePrivate: true,
      benignSubdomains: false,
      benignList: DEFAULT_BENIGN_DOMAINS,
    });
    expect(filtered.visible).toHaveLength(0);
    expect(filtered.hiddenPrivate).toHaveLength(9);
  });
});

describe("noise.txt", () => {
  const iocs = extractIndicators(noise);

  it("produces no indicators except the explicitly labelled README.md domain", () => {
    expect(iocs).toHaveLength(1);
    expect(iocs[0]).toMatchObject({
      type: "domain",
      value: "readme.md",
      original: "README.md",
      firstLine: 12,
    });
    expect(iocs[0]?.tags).toContain("Possible file name");
  });

  it("rejects versions, GUIDs, MACs, timestamps, bad hex and 1.2.3.4.5", () => {
    const values = iocs.map((ioc) => ioc.value).join(" ");
    expect(values).not.toContain("19045");
    expect(values).not.toContain("b6f4f0a");
    expect(values).not.toContain("aa:bb");
    expect(values).not.toContain("12:30");
    expect(values).not.toContain("a3f1c9e7b5d2486c0f1a2b3c4d5e6f7");
    expect(values).not.toContain("1.2.3.4.5");
  });
});
