import { parseUrl } from "./url";
import { isValidDomain } from "./domain";
import type { Ioc } from "./types";

/**
 * Built-in benign list. Users can edit it in Settings; the edited list is
 * persisted in localStorage under the app slug.
 */
export const DEFAULT_BENIGN_DOMAINS: readonly string[] = [
  "microsoft.com",
  "office.com",
  "windows.net",
  "microsoftonline.com",
  "office365.com",
  "sharepoint.com",
  "live.com",
  "outlook.com",
  "azure.com",
  "azureedge.net",
  "bing.com",
  "msn.com",
  "google.com",
  "gstatic.com",
  "googleapis.com",
  "googlevideo.com",
  "gmail.com",
  "youtube.com",
  "apple.com",
  "amazon.com",
  "amazonaws.com",
  "cloudflare.com",
  "github.com",
  "mozilla.org",
  "w3.org",
  "schema.org",
  "example.com",
  "example.net",
  "example.org",
  "yahoo.com",
  "linkedin.com",
  "facebook.com",
  "instagram.com",
  "whatsapp.com",
  "x.com",
  "twitter.com",
  "adobe.com",
  "oracle.com",
  "ibm.com",
  "redhat.com",
  "ubuntu.com",
  "debian.org",
  "python.org",
  "nodejs.org",
  "npmjs.com",
  "apache.org",
  "nginx.org",
  "letsencrypt.org",
  "digicert.com",
  "akamai.net",
  "akamaized.net",
  "fastly.net",
  "jsdelivr.net",
  "unpkg.com",
  "virustotal.com",
  "abuse.ch",
  "sans.org",
  "mitre.org",
  "cisa.gov",
  "iana.org",
  "icann.org",
  "ietf.org",
  "wikipedia.org",
  "tailwindcss.com",
  "vitejs.dev",
  "typescriptlang.org",
];

/** Normalise one entry: strip scheme, `www.`, wildcard marker and trailing dot. */
export function normaliseBenignEntry(entry: string): string {
  let value = entry.trim().toLowerCase();
  value = value.replace(/^[a-z]+:\/\//, "");
  value = value.replace(/^[*.]+/, "");
  value = value.replace(/^www\./, "");
  value = value.replace(/[/?#].*$/, "");
  value = value.replace(/\.+$/, "");
  return value;
}

export function parseBenignList(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(/[\n,;]+/)) {
    const value = normaliseBenignEntry(raw);
    if (!value || !isValidDomain(value) || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

export function serialiseBenignList(list: readonly string[]): string {
  return list.join("\n");
}

export function isBenignDomain(
  domain: string,
  benignList: readonly string[],
  includeSubdomains: boolean,
): boolean {
  const value = domain.toLowerCase().replace(/\.$/, "");
  for (const entry of benignList) {
    if (value === entry) return true;
    if (includeSubdomains && value.endsWith(`.${entry}`)) return true;
  }
  return false;
}

/** Benign checking applies to domains, URLs and email addresses. */
export function isBenignIoc(
  ioc: Ioc,
  benignList: readonly string[],
  includeSubdomains: boolean,
): boolean {
  if (benignList.length === 0) return false;
  if (ioc.type === "domain") return isBenignDomain(ioc.value, benignList, includeSubdomains);
  if (ioc.type === "url") {
    const parsed = parseUrl(ioc.value);
    if (!parsed || parsed.hostKind !== "domain") return false;
    return isBenignDomain(parsed.host, benignList, includeSubdomains);
  }
  if (ioc.type === "email") {
    const at = ioc.value.lastIndexOf("@");
    if (at < 0) return false;
    return isBenignDomain(ioc.value.slice(at + 1), benignList, includeSubdomains);
  }
  return false;
}
