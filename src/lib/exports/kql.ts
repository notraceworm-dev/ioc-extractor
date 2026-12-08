import { formatUtc, type ExportRow } from "./common";

export type LookbackDays = 1 | 7 | 30 | 90;

export interface QueryOptions {
  lookbackDays?: LookbackDays;
  generatedAt?: Date;
}

function valuesOf(rows: readonly ExportRow[], types: readonly string[]): string[] {
  const seen = new Set<string>();
  const values: string[] = [];
  for (const row of rows) {
    if (!types.includes(row.type) || seen.has(row.value)) continue;
    seen.add(row.value);
    values.push(row.value);
  }
  return values;
}

function kqlArray(values: readonly string[]): string {
  return `dynamic([${values.map((value) => JSON.stringify(value)).join(", ")}])`;
}

/** DeviceNetworkEvents.RemoteUrl frequently has no scheme. */
function withoutScheme(value: string): string {
  return value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function emailDomains(values: readonly string[]): string[] {
  const domains = new Set<string>();
  for (const value of values) {
    const at = value.lastIndexOf("@");
    if (at >= 0) domains.add(value.slice(at + 1).toLowerCase());
  }
  return [...domains];
}

function block(title: string, body: string): string {
  return `// ---- ${title} ----\n${body.trim()}\n`;
}

export function buildKql(rows: readonly ExportRow[], options: QueryOptions = {}): string {
  const lookback = options.lookbackDays ?? 30;
  const generated = formatUtc(options.generatedAt ?? new Date());
  const header = [
    "// ============================================================",
    "// SOC Toolkit - IOC Extractor - Microsoft Sentinel KQL hunt",
    `// Generated ${generated} | lookback ${lookback}d | ${rows.length} indicators`,
    "// Paste into Microsoft Defender XDR / Sentinel Advanced Hunting.",
    "// Review the results before blocking or isolating anything.",
    "// ============================================================",
    "",
  ].join("\n");

  const blocks: string[] = [];

  const ipValues = valuesOf(rows, ["ipv4", "ipv6"]);
  if (ipValues.length > 0) {
    blocks.push(
      block(
        `IP indicators (${ipValues.length})`,
        `let ip_iocs = ${kqlArray(ipValues)};
DeviceNetworkEvents
| where Timestamp > ago(${lookback}d)
| where RemoteIP in (ip_iocs)
| project Timestamp, DeviceName, RemoteIP, RemotePort, RemoteUrl, InitiatingProcessFileName;

union isfuzzy=true CommonSecurityLog
| where TimeGenerated > ago(${lookback}d)
| where SourceIP in (ip_iocs) or DestinationIP in (ip_iocs)
| project TimeGenerated, DeviceVendor, SourceIP, DestinationIP, DestinationHostName, DeviceAction;`,
      ),
    );
  }

  const domainValues = valuesOf(rows, ["domain"]);
  if (domainValues.length > 0) {
    blocks.push(
      block(
        `Domain indicators (${domainValues.length})`,
        `let domain_iocs = ${kqlArray(domainValues)};
DeviceNetworkEvents
| where Timestamp > ago(${lookback}d)
| where RemoteUrl has_any (domain_iocs)
| project Timestamp, DeviceName, RemoteUrl, RemoteIP, InitiatingProcessFileName;

EmailUrlInfo
| where Timestamp > ago(${lookback}d)
| where UrlDomain in (domain_iocs)
| project Timestamp, NetworkMessageId, UrlDomain, Url;

DnsEvents
| where TimeGenerated > ago(${lookback}d)
| where Name in~ (domain_iocs)
| project TimeGenerated, Name, QueryType, Computer, ClientIP;`,
      ),
    );
  }

  const urlValues = valuesOf(rows, ["url"]);
  if (urlValues.length > 0) {
    const urlPathValues = unique(urlValues.map(withoutScheme));
    blocks.push(
      block(
        `URL indicators (${urlValues.length})`,
        `let url_iocs = ${kqlArray(urlValues)};
let url_path_iocs = ${kqlArray(urlPathValues)};
DeviceNetworkEvents
| where Timestamp > ago(${lookback}d)
| where RemoteUrl has_any (url_path_iocs)
| project Timestamp, DeviceName, RemoteUrl, RemoteIP, InitiatingProcessFileName;

EmailUrlInfo
| where Timestamp > ago(${lookback}d)
| where Url in (url_iocs)
| project Timestamp, NetworkMessageId, Url, UrlDomain;

UrlClickEvents
| where Timestamp > ago(${lookback}d)
| where Url in (url_iocs)
| project Timestamp, Url, NetworkMessageId, ActionType, AccountUpn;`,
      ),
    );
  }

  for (const hash of [
    { type: "md5", column: "MD5" },
    { type: "sha1", column: "SHA1" },
    { type: "sha256", column: "SHA256" },
    { type: "sha512", column: "SHA512" },
  ] as const) {
    const hashValues = valuesOf(rows, [hash.type]);
    if (hashValues.length === 0) continue;
    blocks.push(
      block(
        `${hash.column} hashes (${hashValues.length})`,
        `let ${hash.type}_iocs = ${kqlArray(hashValues)};
DeviceFileEvents
| where Timestamp > ago(${lookback}d)
| where ${hash.column} in (${hash.type}_iocs)
| project Timestamp, DeviceName, FileName, FolderPath, SHA1, SHA256, MD5, InitiatingProcessFileName;`,
      ),
    );
  }

  const emailValues = valuesOf(rows, ["email"]);
  if (emailValues.length > 0) {
    const emailDomainValues = emailDomains(emailValues);
    blocks.push(
      block(
        `Email indicators (${emailValues.length})`,
        `let email_iocs = ${kqlArray(emailValues)};
let email_domain_iocs = ${kqlArray(emailDomainValues)};
EmailEvents
| where Timestamp > ago(${lookback}d)
| where SenderFromAddress in (email_iocs) or SenderMailFromAddress in (email_iocs) or SenderFromDomain in~ (email_domain_iocs)
| project Timestamp, NetworkMessageId, Subject, SenderFromAddress, SenderFromDomain, RecipientEmailAddress;`,
      ),
    );
  }

  const filenameValues = valuesOf(rows, ["filename"]);
  if (filenameValues.length > 0) {
    blocks.push(
      block(
        `File names (${filenameValues.length})`,
        `let filename_iocs = ${kqlArray(filenameValues)};
DeviceFileEvents
| where Timestamp > ago(${lookback}d)
| where FileName in (filename_iocs)
| project Timestamp, DeviceName, FileName, FolderPath, SHA256, InitiatingProcessFileName;`,
      ),
    );
  }

  const registryValues = valuesOf(rows, ["registry"]);
  if (registryValues.length > 0) {
    blocks.push(
      block(
        `Registry keys (${registryValues.length})`,
        `let registry_iocs = ${kqlArray(registryValues)};
DeviceRegistryEvents
| where Timestamp > ago(${lookback}d)
| where RegistryKey has_any (registry_iocs)
| project Timestamp, DeviceName, RegistryKey, RegistryValueName, RegistryValueData, ActionType;`,
      ),
    );
  }

  const cveValues = valuesOf(rows, ["cve"]);
  if (cveValues.length > 0) {
    blocks.push(
      block(
        `Vulnerabilities (${cveValues.length})`,
        `// DeviceTvmSoftwareVulnerabilities is a point-in-time inventory table: no timestamp filter.
let cve_iocs = ${kqlArray(cveValues)};
DeviceTvmSoftwareVulnerabilities
| where CveId in (cve_iocs)
| project DeviceName, SoftwareName, SoftwareVersion, CveId, VulnerabilitySeverityLevel, RecommendedSecurityUpdate;`,
      ),
    );
  }

  const attackValues = valuesOf(rows, ["attack"]);
  if (attackValues.length > 0) {
    blocks.push(
      block(
        `ATT&CK techniques (${attackValues.length})`,
        `let attack_iocs = ${kqlArray(attackValues)};
SecurityAlert
| where TimeGenerated > ago(${lookback}d)
| where AttackTechniques has_any (attack_iocs)
| project TimeGenerated, AlertName, AlertSeverity, AttackTechniques, ProviderName;`,
      ),
    );
  }

  const bitcoinValues = valuesOf(rows, ["bitcoin"]);
  if (bitcoinValues.length > 0) {
    blocks.push(
      block(
        `Bitcoin addresses (${bitcoinValues.length})`,
        `// Bitcoin addresses have no default Advanced Hunting table. Hunt them in email body,
// proxy or DNS logs that you ingest, for example:
// let btc_iocs = ${kqlArray(bitcoinValues)};
// union isfuzzy=true EmailEvents, CommonSecurityLog
// | where Timestamp > ago(${lookback}d)
// | where RawData has_any (btc_iocs);`,
      ),
    );
  }

  if (blocks.length === 0) {
    return `${header}// No indicators of a type with a hunting query were selected.`;
  }
  return `${header}${blocks.join("\n")}`;
}
