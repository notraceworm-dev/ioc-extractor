export const IOC_TYPES = [
  "ipv4",
  "ipv6",
  "domain",
  "url",
  "email",
  "md5",
  "sha1",
  "sha256",
  "sha512",
  "cve",
  "attack",
  "filename",
  "registry",
  "bitcoin",
] as const;

export type IocType = (typeof IOC_TYPES)[number];

export const TYPE_LABELS: Record<IocType, string> = {
  ipv4: "IPv4",
  ipv6: "IPv6",
  domain: "Domain",
  url: "URL",
  email: "Email",
  md5: "MD5",
  sha1: "SHA-1",
  sha256: "SHA-256",
  sha512: "SHA-512",
  cve: "CVE",
  attack: "ATT&CK",
  filename: "File name",
  registry: "Registry",
  bitcoin: "Bitcoin",
};

/** Display order used by counters, grouped exports and the KQL generator. */
export const TYPE_ORDER: readonly IocType[] = IOC_TYPES;

export interface Ioc {
  type: IocType;
  /** Normalised, refanged value used for deduplication and lookups. */
  value: string;
  /** Text exactly as it appeared in the source (may be defanged). */
  original: string;
  /** Number of distinct occurrences of the normalised value. */
  count: number;
  /** 1-based line number of the first occurrence. */
  firstLine: number;
  /** Up to ~120 characters of source text around the first occurrence. */
  context: string;
  /** Human-readable tags, e.g. "Private/Reserved: RFC 1918 private". */
  tags: string[];
  /** Set when the IOC is private/reserved; the reason string names the range. */
  reserved?: string;
  port?: number;
}

export interface ExtractOptions {
  /**
   * Also emit the host of every URL and the domain of every email as its own
   * domain/IP indicator (the brief's toggle, on by default).
   */
  extractHosts: boolean;
}

export const DEFAULT_EXTRACT_OPTIONS: ExtractOptions = { extractHosts: true };

export interface Span {
  start: number;
  end: number;
}

/**
 * A match still expressed in refanged-text offsets. `start`/`end` become
 * offsets in the original text once merged.
 */
export interface RawMatch extends Span {
  type: IocType;
  value: string;
  reserved?: string;
  port?: number;
  tags?: string[];
}

export function iocId(ioc: Pick<Ioc, "type" | "value">): string {
  return `${ioc.type}:${ioc.value}`;
}

export function appendTag(ioc: Pick<Ioc, "tags">, tag: string): void {
  if (!ioc.tags.includes(tag)) ioc.tags.push(tag);
}
