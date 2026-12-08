import { describe, expect, it } from "vitest";
import type { ExportRow } from "../lib/exports/common";
import { buildKql } from "../lib/exports/kql";

function row(type: ExportRow["type"], value: string): ExportRow {
  return {
    type,
    label: type.toUpperCase(),
    value,
    valueDefanged: value,
    count: 1,
    firstLine: 1,
    tags: "",
    context: "",
  };
}

const ALL: ExportRow[] = [
  row("ipv4", "198.51.100.23"),
  row("ipv6", "2001:db8::1"),
  row("domain", "evil.example.com"),
  row("url", "https://evil.example.com/x"),
  row("email", "user@example.com"),
  row("md5", "a".repeat(32)),
  row("sha1", "b".repeat(40)),
  row("sha256", "c".repeat(64)),
  row("sha512", "d".repeat(128)),
  row("filename", "update.ps1"),
  row("registry", "HKLM\\Software\\X"),
  row("cve", "CVE-2024-1234"),
  row("attack", "T1566"),
  row("bitcoin", "1Abcdefghijklmnopqrstuvwxyz1234"),
];

describe("buildKql", () => {
  it("emits IP queries with both tables and the lookback", () => {
    const kql = buildKql(ALL, { lookbackDays: 90, generatedAt: new Date("2026-12-09T10:15:00Z") });
    expect(kql).toContain("Generated 2026-12-09 10:15 UTC");
    expect(kql).toContain("let ip_iocs = dynamic([\"198.51.100.23\", \"2001:db8::1\"]);");
    expect(kql).toContain("DeviceNetworkEvents");
    expect(kql).toContain("| where Timestamp > ago(90d)");
    expect(kql).toContain("RemoteIP in (ip_iocs)");
    expect(kql).toContain("union isfuzzy=true CommonSecurityLog");
    expect(kql).toContain("SourceIP in (ip_iocs) or DestinationIP in (ip_iocs)");
  });

  it("emits domain and URL queries", () => {
    const kql = buildKql(ALL);
    expect(kql).toContain("RemoteUrl has_any (domain_iocs)");
    expect(kql).toContain("EmailUrlInfo");
    expect(kql).toContain("UrlDomain in (domain_iocs)");
    expect(kql).toContain("DnsEvents");
    expect(kql).toContain("Name in~ (domain_iocs)");
    expect(kql).toContain("let url_iocs = dynamic([\"https://evil.example.com/x\"]);");
    expect(kql).toContain("let url_path_iocs = dynamic([\"evil.example.com/x\"]);");
    expect(kql).toContain("RemoteUrl has_any (url_path_iocs)");
    expect(kql).toContain("UrlClickEvents");
    expect(kql).toContain("where Url in (url_iocs)");
  });

  it("uses the right column for each hash type", () => {
    const kql = buildKql(ALL);
    expect(kql).toContain("let md5_iocs");
    expect(kql).toContain("where MD5 in (md5_iocs)");
    expect(kql).toContain("where SHA1 in (sha1_iocs)");
    expect(kql).toContain("where SHA256 in (sha256_iocs)");
    expect(kql).toContain("where SHA512 in (sha512_iocs)");
    expect(kql).toContain("DeviceFileEvents");
  });

  it("emits the email, registry, CVE and ATT&CK hunts", () => {
    const kql = buildKql(ALL);
    expect(kql).toContain("SenderFromAddress in (email_iocs) or SenderMailFromAddress in (email_iocs)");
    expect(kql).toContain("SenderFromDomain in~ (email_domain_iocs)");
    expect(kql).toContain("let email_domain_iocs = dynamic([\"example.com\"]);");
    expect(kql).toContain("RegistryKey has_any (registry_iocs)");
    expect(kql).toContain("DeviceTvmSoftwareVulnerabilities");
    expect(kql).toContain("CveId in (cve_iocs)");
    expect(kql).toContain("SecurityAlert");
    expect(kql).toContain("AttackTechniques has_any (attack_iocs)");
  });

  it("notes that Bitcoin addresses have no default table", () => {
    expect(buildKql(ALL)).toContain("Bitcoin addresses have no default Advanced Hunting table");
  });

  it("JSON-escapes values inside dynamic arrays", () => {
    const kql = buildKql([row("registry", 'HKLM\\Software\\"odd"')]);
    expect(kql).toContain('"HKLM\\\\Software\\\\\\"odd\\""');
  });

  it("returns a comment when there is nothing to query", () => {
    expect(buildKql([])).toContain("No indicators of a type with a hunting query");
  });
});
