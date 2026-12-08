import { isValidDomain, overlapsSorted, sortSpans } from "./domain";
import { isValidIpv4 } from "./ipv4";
import { isValidIpv6 } from "./ipv6";
import type { RawMatch, Span } from "./types";

export type HostKind = "domain" | "ipv4" | "ipv6";

export interface HostRef extends Span {
  kind: HostKind;
  value: string;
  port?: number;
}

export interface UrlExtraction {
  matches: RawMatch[];
  hosts: HostRef[];
}

const URL_RE = /(?<![A-Za-z0-9+.-])(?:https?|ftp):\/\/[^\s<>"'`]+/gi;

const TRAILING_PUNCT = /[.,;:!?'"]$/;

function trimUrl(candidate: string): string {
  let value = candidate;
  for (;;) {
    if (TRAILING_PUNCT.test(value)) {
      value = value.slice(0, -1);
      continue;
    }
    const last = value.at(-1);
    if (last === ")" && count(value, "(") < count(value, ")")) {
      value = value.slice(0, -1);
      continue;
    }
    if (last === "]" && count(value, "[") < count(value, "]")) {
      value = value.slice(0, -1);
      continue;
    }
    if (last === "}" && count(value, "{") < count(value, "}")) {
      value = value.slice(0, -1);
      continue;
    }
    break;
  }
  return value;
}

function count(haystack: string, needle: string): number {
  let total = 0;
  for (const ch of haystack) if (ch === needle) total += 1;
  return total;
}

export interface ParsedUrl {
  scheme: "http" | "https" | "ftp";
  /** Normalised URL (scheme + host lower-cased). */
  value: string;
  host: string;
  hostKind: HostKind;
  port?: number;
  /** Host offsets relative to the full URL string. */
  hostStart: number;
  hostEnd: number;
}

export function parseUrl(candidate: string): ParsedUrl | null {
  const stripped = trimUrl(candidate);
  const m = /^(https?|ftp):\/\/([^/?#]*)(.*)$/i.exec(stripped);
  if (!m) return null;
  const scheme = m[1].toLowerCase() as ParsedUrl["scheme"];
  const authority = m[2];
  const rest = m[3];
  if (!authority) return null;

  const credentialSplit = authority.lastIndexOf("@");
  const userinfo = credentialSplit >= 0 ? authority.slice(0, credentialSplit + 1) : "";
  const hostPort = authority.slice(userinfo.length);
  if (!hostPort) return null;

  let host = hostPort;
  let port: number | undefined;
  let hostKind: HostKind;
  let bracketStart = 0;

  if (hostPort.startsWith("[")) {
    const close = hostPort.indexOf("]");
    if (close < 0) return null;
    const inner = hostPort.slice(1, close);
    if (!isValidIpv6(inner)) return null;
    host = inner;
    hostKind = "ipv6";
    bracketStart = 1;
    const portMatch = /^:(\d{1,5})$/.exec(hostPort.slice(close + 1));
    if (portMatch) {
      const parsed = Number(portMatch[1]);
      if (!(parsed >= 1 && parsed <= 65535)) return null;
      port = parsed;
    } else if (hostPort.length !== close + 1) {
      return null;
    }
  } else {
    const portMatch = /^(.*):(\d{1,5})$/.exec(hostPort);
    let bareHost = hostPort;
    if (portMatch) {
      bareHost = portMatch[1];
      const parsed = Number(portMatch[2]);
      if (!(parsed >= 1 && parsed <= 65535)) return null;
      port = parsed;
    }
    host = bareHost;
    if (isValidIpv4(host)) hostKind = "ipv4";
    else if (isValidIpv6(host)) hostKind = "ipv6";
    else if (isValidDomain(host)) hostKind = "domain";
    else return null;
    bracketStart = 0;
  }

  const authorityStart = m[1].length + 3;
  const hostStartInFull = authorityStart + userinfo.length + bracketStart;
  const hostEndInFull = hostStartInFull + host.length;

  const normalisedHost = host.toLowerCase();
  const normalisedAuthority =
    userinfo + (bracketStart === 1 ? `[${normalisedHost}]` : normalisedHost) +
    (port !== undefined ? `:${port}` : "");
  const value = `${scheme}://${normalisedAuthority}${rest}`;

  return {
    scheme,
    value,
    host: normalisedHost,
    hostKind,
    port,
    hostStart: hostStartInFull,
    hostEnd: hostEndInFull,
  };
}

export function extractUrls(text: string): UrlExtraction {
  const matches: RawMatch[] = [];
  const hosts: HostRef[] = [];
  URL_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = URL_RE.exec(text)) !== null) {
    const raw = m[0];
    const parsed = parseUrl(raw);
    if (!parsed) continue;
    const start = m.index;
    const end = start + trimUrl(raw).length;
    const tags: string[] = [];
    if (parsed.port !== undefined) tags.push(`Port ${parsed.port}`);
    matches.push({ type: "url", value: parsed.value, start, end, tags, port: parsed.port });
    hosts.push({
      kind: parsed.hostKind,
      value: parsed.host,
      start: start + parsed.hostStart,
      end: start + parsed.hostEnd,
      port: parsed.port,
    });
  }
  return { matches, hosts };
}

// Schemeless "host/path" tokens, e.g. files.blob.core.windows.net/exfil/data.zip.
// The host must have a known TLD; the value is kept without inventing a scheme.
const SCHEMELESS_RE =
  /(?<![A-Za-z0-9_.-])((?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63})(?::(\d{1,5}))?(\/[^\s<>"'`]*)/g;

export function extractSchemelessUrls(text: string, skip: readonly Span[] = []): UrlExtraction {
  const matches: RawMatch[] = [];
  const hosts: HostRef[] = [];
  const sortedSkip = sortSpans(skip);
  SCHEMELESS_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = SCHEMELESS_RE.exec(text)) !== null) {
    const start = m.index;
    const raw = m[0];
    const end = start + raw.length;
    if (sortedSkip.length > 0 && overlapsSorted({ start, end }, sortedSkip)) continue;

    const candidate = trimUrl(raw);
    const parts = /^([^/:]+)(?::(\d{1,5}))?(\/.*)$/.exec(candidate);
    if (!parts) continue;
    const host = parts[1];
    if (!isValidDomain(host)) continue;

    let port: number | undefined;
    if (parts[2]) {
      const parsedPort = Number(parts[2]);
      if (!(parsedPort >= 1 && parsedPort <= 65535)) continue;
      port = parsedPort;
    }

    const normalisedHost = host.toLowerCase();
    const value = `${normalisedHost}${port !== undefined ? `:${port}` : ""}${parts[3]}`;
    const tags: string[] = [];
    if (port !== undefined) tags.push(`Port ${port}`);
    matches.push({
      type: "url",
      value,
      start,
      end: start + candidate.length,
      tags,
      port,
    });
    hosts.push({
      kind: "domain",
      value: normalisedHost,
      start,
      end: start + host.length,
      port,
    });
  }
  return { matches, hosts };
}
