import type { IocType } from "../types";
import { uuidV5 } from "../uuid";
import type { ExportRow } from "./common";

/** Fixed namespace so bundle/indicator ids are deterministic across runs. */
export const STIX_NAMESPACE = "b9c2f7a4-6e0d-4b1c-9f8a-3d5e7c1a2b40";

const HASH_PATHS: Partial<Record<IocType, string>> = {
  md5: "file:hashes.'MD5'",
  sha1: "file:hashes.'SHA-1'",
  sha256: "file:hashes.'SHA-256'",
  sha512: "file:hashes.'SHA-512'",
};

const SIMPLE_PATHS: Partial<Record<IocType, string>> = {
  ipv4: "ipv4-addr:value",
  ipv6: "ipv6-addr:value",
  domain: "domain-name:value",
  url: "url:value",
  email: "email-addr:value",
  filename: "file:name",
  registry: "windows-registry-key:key",
  cve: "software:name",
  attack: "x-mitre-attack-pattern:x_mitre_id",
  bitcoin: "x-bitcoin-address:value",
};

/** STIX string literal escaping: backslash then single quote. */
export function escapeStix(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export function stixPattern(type: IocType, value: string): string {
  const path = HASH_PATHS[type] ?? SIMPLE_PATHS[type];
  if (!path) throw new Error(`No STIX pattern mapping for ${type}`);
  return `[${path} = '${escapeStix(value)}']`;
}

export interface StixIndicator {
  type: "indicator";
  spec_version: "2.1";
  id: string;
  created: string;
  modified: string;
  valid_from: string;
  name: string;
  description: string;
  pattern: string;
  pattern_type: "stix";
  pattern_version: "2.1";
  labels: string[];
}

export interface StixBundle {
  type: "bundle";
  id: string;
  objects: StixIndicator[];
}

export function buildStixObjects(
  rows: readonly ExportRow[],
  now = new Date().toISOString(),
): StixIndicator[] {
  const seen = new Set<string>();
  const objects: StixIndicator[] = [];
  for (const row of rows) {
    const dedupeKey = `${row.type}|${row.value}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const id = uuidV5(STIX_NAMESPACE, `indicator|${row.type}|${row.value}`);
    objects.push({
      type: "indicator",
      spec_version: "2.1",
      id: `indicator--${id}`,
      created: now,
      modified: now,
      valid_from: now,
      name: `${row.label}: ${row.value}`,
      description: `Tags: ${row.tags || "none"} | First line ${row.firstLine} | Count ${row.count}`,
      pattern: stixPattern(row.type, row.value),
      pattern_type: "stix",
      pattern_version: "2.1",
      labels: ["malicious-activity"],
    });
  }
  return objects.sort((a, b) => a.id.localeCompare(b.id));
}

export function buildStixBundle(rows: readonly ExportRow[], now?: string): StixBundle {
  const objects = buildStixObjects(rows, now);
  const ids = objects.map((object) => object.id).join(",");
  return {
    type: "bundle",
    id: `bundle--${uuidV5(STIX_NAMESPACE, `bundle|${ids}`)}`,
    objects,
  };
}

export function buildStixJson(rows: readonly ExportRow[], now?: string): string {
  return JSON.stringify(buildStixBundle(rows, now), null, 2);
}
