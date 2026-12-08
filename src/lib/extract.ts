import { extractAttackTechniques } from "./attack";
import { extractBitcoinAddresses } from "./bitcoin";
import { extractCves } from "./cve";
import { extractDomains } from "./domain";
import { extractEmails } from "./email";
import { extractFilenames } from "./filename";
import { extractHashes } from "./hashes";
import { classifyIpv4, extractIpv4 } from "./ipv4";
import { classifyIpv6, extractIpv6 } from "./ipv6";
import { refang, toOriginalSpan, type RefangedText } from "./refang";
import { extractRegistryKeys } from "./registry";
import { buildLineStarts, lineNumberAt, makeContext } from "./text";
import {
  DEFAULT_EXTRACT_OPTIONS,
  TYPE_ORDER,
  type ExtractOptions,
  type Ioc,
  type IocType,
  type RawMatch,
  type Span,
} from "./types";
import { extractUrls, extractSchemelessUrls } from "./url";

export type ProgressCallback = (percent: number, stage: string) => void;

const noop: ProgressCallback = () => undefined;

interface Accumulator {
  type: IocType;
  value: string;
  firstStart: number;
  firstEnd: number;
  positions: Set<number>;
  tags: Set<string>;
  reserved?: string;
  port?: number;
}

/** Merge raw matches in refanged coordinates into deduplicated indicators. */
export function mergeRawMatches(
  input: string,
  refanged: RefangedText,
  raws: readonly RawMatch[],
): Ioc[] {
  const accumulators = new Map<string, Accumulator>();

  for (const raw of raws) {
    const span = toOriginalSpan(refanged, raw);
    if (span.end <= span.start) continue;
    const key = `${raw.type}\u0000${raw.value}`;
    let acc = accumulators.get(key);
    if (!acc) {
      acc = {
        type: raw.type,
        value: raw.value,
        firstStart: span.start,
        firstEnd: span.end,
        positions: new Set<number>(),
        tags: new Set<string>(),
      };
      accumulators.set(key, acc);
    } else if (span.start < acc.firstStart) {
      acc.firstStart = span.start;
      acc.firstEnd = span.end;
    }
    acc.positions.add(span.start);
    if (raw.reserved && !acc.reserved) acc.reserved = raw.reserved;
    if (raw.port !== undefined && acc.port === undefined) acc.port = raw.port;
    for (const tag of raw.tags ?? []) acc.tags.add(tag);
  }

  const lineStarts = buildLineStarts(input);
  const iocs: Ioc[] = [];
  for (const acc of accumulators.values()) {
    const tags = new Set(acc.tags);
    if (acc.reserved) tags.add(`Private/Reserved: ${acc.reserved}`);
    if (acc.port !== undefined) tags.add(`Port ${acc.port}`);
    iocs.push({
      type: acc.type,
      value: acc.value,
      original: input.slice(acc.firstStart, acc.firstEnd),
      count: acc.positions.size,
      firstLine: lineNumberAt(lineStarts, acc.firstStart),
      context: makeContext(input, acc.firstStart, acc.firstEnd),
      tags: [...tags],
      reserved: acc.reserved,
      port: acc.port,
    });
  }

  const order = new Map<IocType, number>(TYPE_ORDER.map((type, index) => [type, index]));
  return iocs.sort(
    (a, b) => a.firstLine - b.firstLine || (order.get(a.type) ?? 0) - (order.get(b.type) ?? 0),
  );
}

function hostMatches(
  hosts: readonly { kind: IocType; value: string; start: number; end: number; port?: number }[],
): RawMatch[] {
  return hosts.map((host) => ({
    type: host.kind,
    value: host.value,
    start: host.start,
    end: host.end,
    port: host.port,
    reserved:
      host.kind === "ipv4"
        ? classifyIpv4(host.value)
        : host.kind === "ipv6"
          ? classifyIpv6(host.value)
          : undefined,
  }));
}

function within(span: Span, spans: readonly Span[]): boolean {
  return spans.some((s) => span.start >= s.start && span.end <= s.end);
}

export function extractIndicators(
  input: string,
  options: ExtractOptions = DEFAULT_EXTRACT_OPTIONS,
  onProgress: ProgressCallback = noop,
): Ioc[] {
  if (!input.trim()) return [];
  onProgress(2, "Refanging defanged indicators");
  const refanged = refang(input);
  const text = refanged.text;

  onProgress(10, "Extracting URLs");
  const urls = extractUrls(text);
  onProgress(18, "Extracting email addresses");
  const emails = extractEmails(text, urls.matches);
  const schemeless = extractSchemelessUrls(text, [...urls.matches, ...emails.matches]);

  onProgress(30, "Extracting domains");
  const domains = extractDomains(text, {
    skip: [...urls.matches, ...schemeless.matches, ...emails.matches],
  });

  const hostSpans: Span[] = [
    ...urls.hosts,
    ...schemeless.hosts,
    ...emails.matches.map((e) => ({ start: e.domainStart, end: e.domainEnd })),
  ];

  onProgress(42, "Extracting IPv4 addresses");
  let ipv4 = extractIpv4(text);
  onProgress(52, "Extracting IPv6 addresses");
  let ipv6 = extractIpv6(text);
  if (!options.extractHosts) {
    // The host is already part of the URL indicator; keep the toggle honest.
    ipv4 = ipv4.filter((m) => !within(m, hostSpans));
    ipv6 = ipv6.filter((m) => !within(m, hostSpans));
  }

  onProgress(62, "Extracting file hashes");
  const hashes = extractHashes(text);
  onProgress(72, "Extracting CVEs and ATT&CK IDs");
  const cves = extractCves(text);
  const attack = extractAttackTechniques(text);
  onProgress(80, "Extracting file names and registry keys");
  const filenames = extractFilenames(text);
  const registry = extractRegistryKeys(text);
  onProgress(88, "Extracting Bitcoin addresses");
  const bitcoin = extractBitcoinAddresses(text);

  const raws: RawMatch[] = [
    ...urls.matches,
    ...schemeless.matches,
    ...emails.matches,
    ...domains,
    ...ipv4,
    ...ipv6,
    ...hashes,
    ...cves,
    ...attack,
    ...filenames,
    ...registry,
    ...bitcoin,
  ];

  if (options.extractHosts) {
    raws.push(...hostMatches(urls.hosts));
    raws.push(...hostMatches(schemeless.hosts));
    for (const email of emails.matches) {
      raws.push({
        type: "domain",
        value: email.domain,
        start: email.domainStart,
        end: email.domainEnd,
      });
    }
  }

  onProgress(95, "Deduplicating and classifying");
  const iocs = mergeRawMatches(input, refanged, raws);
  onProgress(100, "Done");
  return iocs;
}
