import type { RawMatch } from "./types";

const PREFIX_MAP: Record<string, string> = {
  hklm: "HKEY_LOCAL_MACHINE",
  hkcu: "HKEY_CURRENT_USER",
  hkcr: "HKEY_CLASSES_ROOT",
  hku: "HKEY_USERS",
};

const REGISTRY_RE =
  /(?<![A-Za-z0-9])(?:HKEY_LOCAL_MACHINE|HKEY_CURRENT_USER|HKEY_CLASSES_ROOT|HKEY_USERS|HKLM|HKCU|HKCR|HKU)\\\S[^\r\n"'`]*/gi;

export function normaliseRegistryKey(raw: string): string {
  const trimmed = raw.replace(/[.,;:!?)\]}\s]+$/, "").trim();
  const slash = trimmed.indexOf("\\");
  if (slash < 1) return trimmed;
  const prefix = (PREFIX_MAP[trimmed.slice(0, slash).toLowerCase()] ?? trimmed.slice(0, slash)).toUpperCase();
  return prefix + trimmed.slice(slash);
}

export function extractRegistryKeys(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  REGISTRY_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = REGISTRY_RE.exec(text)) !== null) {
    const value = normaliseRegistryKey(m[0]);
    if (!value.includes("\\") || value.endsWith("\\")) continue;
    matches.push({ type: "registry", value, start: m.index, end: m.index + m[0].length });
  }
  return matches;
}
