import { describe, expect, it } from "vitest";
import type { ExportRow } from "../lib/exports/common";
import type { IocType } from "../lib/types";
import {
  buildStixBundle,
  buildStixJson,
  buildStixObjects,
  escapeStix,
  STIX_NAMESPACE,
  stixPattern,
} from "../lib/exports/stix";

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

const NOW = "2026-12-09T00:00:00.000Z";

describe("escapeStix", () => {
  it("escapes backslashes before quotes", () => {
    expect(escapeStix("plain")).toBe("plain");
    expect(escapeStix("it's")).toBe("it\\'s");
    expect(escapeStix("a\\b")).toBe("a\\\\b");
    expect(escapeStix("a\\'b")).toBe("a\\\\\\'b");
  });
});

describe("stixPattern", () => {
  it.each([
    ["ipv4", "198.51.100.5", "[ipv4-addr:value = '198.51.100.5']"],
    ["ipv6", "2001:db8::1", "[ipv6-addr:value = '2001:db8::1']"],
    ["domain", "evil.example.com", "[domain-name:value = 'evil.example.com']"],
    ["url", "https://evil.example.com/x", "[url:value = 'https://evil.example.com/x']"],
    ["email", "user@example.com", "[email-addr:value = 'user@example.com']"],
    ["md5", "f".repeat(32), `[file:hashes.'MD5' = '${"f".repeat(32)}']`],
    ["sha1", "f".repeat(40), `[file:hashes.'SHA-1' = '${"f".repeat(40)}']`],
    ["sha256", "f".repeat(64), `[file:hashes.'SHA-256' = '${"f".repeat(64)}']`],
    ["sha512", "f".repeat(128), `[file:hashes.'SHA-512' = '${"f".repeat(128)}']`],
    ["filename", "update.ps1", "[file:name = 'update.ps1']"],
    ["registry", "HKLM\\Software\\X", "[windows-registry-key:key = 'HKLM\\\\Software\\\\X']"],
    ["cve", "CVE-2024-1234", "[software:name = 'CVE-2024-1234']"],
    ["attack", "T1566.001", "[x-mitre-attack-pattern:x_mitre_id = 'T1566.001']"],
    ["bitcoin", "1Abc", "[x-bitcoin-address:value = '1Abc']"],
  ])("maps %s", (type, value, expected) => {
    expect(stixPattern(type as IocType, value)).toBe(expected);
  });

  it("escapes quotes and backslashes in the pattern literal", () => {
    expect(stixPattern("registry", "HKLM\\So'ftware")).toBe(
      "[windows-registry-key:key = 'HKLM\\\\So\\'ftware']",
    );
  });
});

describe("buildStixBundle", () => {
  const rows = [
    row("ipv4", "198.51.100.5"),
    row("sha256", "a".repeat(64)),
    row("domain", "evil.example.com"),
    row("ipv4", "198.51.100.5"),
  ];

  it("builds a STIX 2.1 bundle with one indicator per unique IOC", () => {
    const bundle = buildStixBundle(rows, NOW);
    expect(bundle.type).toBe("bundle");
    expect(bundle.id).toMatch(/^bundle--[0-9a-f-]{36}$/);
    expect(bundle.objects).toHaveLength(3);
    for (const object of bundle.objects) {
      expect(object.type).toBe("indicator");
      expect(object.spec_version).toBe("2.1");
      expect(object.pattern_type).toBe("stix");
      expect(object.pattern_version).toBe("2.1");
      expect(object.valid_from).toBe(NOW);
      expect(object.id).toMatch(/^indicator--[0-9a-f-]{36}$/);
      expect(object.labels).toEqual(["malicious-activity"]);
    }
  });

  it("is deterministic for the same input", () => {
    expect(buildStixJson(rows, NOW)).toBe(buildStixJson(rows, NOW));
  });

  it("gives different ids to different values", () => {
    const ids = buildStixObjects([row("ipv4", "198.51.100.5"), row("ipv4", "198.51.100.6")], NOW).map(
      (o) => o.id,
    );
    expect(new Set(ids).size).toBe(2);
  });

  it("changes the bundle id when the content changes", () => {
    const a = buildStixBundle([row("domain", "a.example.com")], NOW).id;
    const b = buildStixBundle([row("domain", "b.example.com")], NOW).id;
    expect(a).not.toBe(b);
  });

  it("uses the fixed namespace for uuid generation", () => {
    expect(STIX_NAMESPACE).toMatch(/^[0-9a-f-]{36}$/);
    expect(buildStixBundle([], NOW).id).toMatch(/^bundle--/);
  });
});
