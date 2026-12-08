import type { IocType } from "./types";

export interface LookupLink {
  label: string;
  url: string;
}

function enc(value: string): string {
  return encodeURIComponent(value);
}

/**
 * External lookups. These are plain links the analyst chooses to open; the
 * app never fetches anything itself. Values are always refanged before use.
 */
export function lookupLinks(type: IocType, value: string): LookupLink[] {
  const links: LookupLink[] = [];
  switch (type) {
    case "ipv4":
    case "ipv6":
      links.push(
        { label: "VirusTotal", url: `https://www.virustotal.com/gui/ip-address/${enc(value)}` },
        { label: "AbuseIPDB", url: `https://www.abuseipdb.com/check/${enc(value)}` },
        { label: "Shodan", url: `https://www.shodan.io/host/${enc(value)}` },
      );
      break;
    case "domain":
      links.push(
        { label: "VirusTotal", url: `https://www.virustotal.com/gui/domain/${enc(value)}` },
        { label: "URLscan.io", url: `https://urlscan.io/search/#${enc(`domain:${value}`)}` },
      );
      break;
    case "url":
      links.push(
        { label: "VirusTotal", url: `https://www.virustotal.com/gui/search/${enc(value)}` },
        { label: "URLscan.io", url: `https://urlscan.io/search/#${enc(value)}` },
      );
      break;
    case "md5":
    case "sha1":
    case "sha256":
    case "sha512":
      links.push(
        { label: "VirusTotal", url: `https://www.virustotal.com/gui/file/${enc(value)}` },
        { label: "MalwareBazaar", url: `https://bazaar.abuse.ch/sample/${enc(value)}/` },
      );
      break;
    case "cve":
      links.push({ label: "NVD", url: `https://nvd.nist.gov/vuln/detail/${enc(value)}` });
      break;
    case "attack": {
      const [technique, sub] = value.split(".");
      const path = sub ? `techniques/${technique}/${sub}/` : `techniques/${value}/`;
      links.push({ label: "MITRE ATT&CK", url: `https://attack.mitre.org/${path}` });
      break;
    }
    default:
      break;
  }
  return links;
}
