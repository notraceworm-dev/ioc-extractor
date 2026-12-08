import type { ExportRow } from "./common";
import type { LookbackDays, QueryOptions } from "./kql";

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

/** Splunk search string quoting: escape backslashes and double quotes. */
export function splQuote(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function splArray(values: readonly string[]): string {
  return values.map(splQuote).join(", ");
}

interface SplGroup {
  key: string;
  types: readonly string[];
  fields: readonly string[];
  statsBy: readonly string[];
}

const GROUPS: readonly SplGroup[] = [
  {
    key: "ip",
    types: ["ipv4", "ipv6"],
    fields: ["src_ip", "dest_ip", "src", "dest"],
    statsBy: ["src_ip", "dest_ip", "host", "sourcetype"],
  },
  {
    key: "domain",
    types: ["domain"],
    fields: ["url_domain", "dest_host", "query", "http_host"],
    statsBy: ["url_domain", "dest_host", "host"],
  },
  {
    key: "url",
    types: ["url"],
    fields: ["url", "http_referrer", "request_url"],
    statsBy: ["url", "host", "sourcetype"],
  },
  {
    key: "md5",
    types: ["md5"],
    fields: ["md5", "file_md5"],
    statsBy: ["md5", "file_name", "host"],
  },
  {
    key: "sha1",
    types: ["sha1"],
    fields: ["sha1", "file_hash"],
    statsBy: ["sha1", "file_name", "host"],
  },
  {
    key: "sha256",
    types: ["sha256"],
    fields: ["sha256", "file_hash"],
    statsBy: ["sha256", "file_name", "host"],
  },
  {
    key: "sha512",
    types: ["sha512"],
    fields: ["sha512"],
    statsBy: ["sha512", "file_name", "host"],
  },
  {
    key: "email",
    types: ["email"],
    fields: ["sender", "recipient", "src_user", "dest_user"],
    statsBy: ["sender", "recipient", "host"],
  },
  {
    key: "filename",
    types: ["filename"],
    fields: ["file_name", "process_name"],
    statsBy: ["file_name", "process_name", "host"],
  },
  {
    key: "registry",
    types: ["registry"],
    fields: ["registry_key"],
    statsBy: ["registry_key", "host"],
  },
  {
    key: "cve",
    types: ["cve"],
    fields: ["cve", "signature"],
    statsBy: ["cve", "host", "sourcetype"],
  },
  {
    key: "attack",
    types: ["attack"],
    fields: ["mitre_id", "attack_id"],
    statsBy: ["mitre_id", "host", "sourcetype"],
  },
  {
    key: "bitcoin",
    types: ["bitcoin"],
    fields: ["address", "btc_address"],
    statsBy: ["address", "host", "sourcetype"],
  },
];

export function buildSpl(rows: readonly ExportRow[], options: QueryOptions = {}): string {
  const lookback: LookbackDays = options.lookbackDays ?? 30;
  const generated = (options.generatedAt ?? new Date()).toISOString().slice(0, 10);
  const header = [
    "# ============================================================",
    "# SOC Toolkit - IOC Extractor - Splunk hunting searches",
    `# Generated ${generated} | lookback ${lookback}d | ${rows.length} indicators`,
    "# Review the results before blocking or isolating anything.",
    "# ============================================================",
    "",
  ].join("\n");

  const searches: string[] = [];
  for (const group of GROUPS) {
    const values = valuesOf(rows, group.types);
    if (values.length === 0) continue;
    const clause = group.fields
      .map((field) => `${field} IN (${splArray(values)})`)
      .join(" OR ");
    searches.push(
      `# ---- ${group.key.toUpperCase()} (${values.length}) ----\n` +
        `index=* (${clause}) earliest=-${lookback}d\n` +
        `| stats count min(_time) as first_seen max(_time) as last_seen by ${group.statsBy.join(", ")}`,
    );
  }

  if (searches.length === 0) {
    return `${header}# No indicators selected.`;
  }
  return `${header}${searches.join("\n\n")}`;
}
