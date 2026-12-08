import { describe, expect, it } from "vitest";
import { extractSchemelessUrls, extractUrls, parseUrl } from "../lib/url";

describe("parseUrl", () => {
  it("normalises scheme and host and keeps path, query and fragment", () => {
    const parsed = parseUrl("HTTPS://Evil.Example.COM:8443/a/B?x=1&y=2#frag");
    expect(parsed?.value).toBe("https://evil.example.com:8443/a/B?x=1&y=2#frag");
    expect(parsed?.host).toBe("evil.example.com");
    expect(parsed?.hostKind).toBe("domain");
    expect(parsed?.port).toBe(8443);
    expect(parsed?.scheme).toBe("https");
  });

  it("accepts ftp and http", () => {
    expect(parseUrl("ftp://files.example.org/pub/x.zip")?.scheme).toBe("ftp");
    expect(parseUrl("http://example.net")?.scheme).toBe("http");
  });

  it("recognises IPv4 hosts with ports", () => {
    const parsed = parseUrl("http://198.51.100.4:8080/x");
    expect(parsed?.hostKind).toBe("ipv4");
    expect(parsed?.host).toBe("198.51.100.4");
    expect(parsed?.port).toBe(8080);
  });

  it("recognises bracketed IPv6 hosts", () => {
    const parsed = parseUrl("http://[2001:db8::1]:8080/x");
    expect(parsed?.hostKind).toBe("ipv6");
    expect(parsed?.host).toBe("2001:db8::1");
    expect(parsed?.port).toBe(8080);
    expect(parsed?.value).toBe("http://[2001:db8::1]:8080/x");
  });

  it("strips trailing punctuation but keeps balanced parentheses", () => {
    expect(parseUrl("https://example.com/a).")?.value).toBe("https://example.com/a");
    expect(parseUrl("https://example.com/a_(b)")?.value).toBe("https://example.com/a_(b)");
    expect(parseUrl("https://example.com/x]")?.value).toBe("https://example.com/x");
  });

  it("keeps userinfo but lowercases the host", () => {
    const parsed = parseUrl("https://User:Pass@Example.com/x");
    expect(parsed?.value).toBe("https://User:Pass@example.com/x");
    expect(parsed?.host).toBe("example.com");
  });

  it.each([
    "https://example.notatld/",
    "http://",
    "http://-broken.example.com/",
    "https://example.com:99999/",
    "just text",
    "ftp://[not-ipv6]/x",
    "https://example.com]extra/",
  ])("rejects %s", (value) => {
    expect(parseUrl(value)).toBeNull();
  });
});

describe("extractUrls", () => {
  it("extracts URLs with their host positions", () => {
    const text = "Go to http://bad.example.org/x now";
    const result = extractUrls(text);
    expect(result.matches).toHaveLength(1);
    const match = result.matches[0];
    expect(match?.value).toBe("http://bad.example.org/x");
    const host = result.hosts[0];
    expect(host?.value).toBe("bad.example.org");
    expect(text.slice(host?.start, host?.end)).toBe("bad.example.org");
    expect(match?.port).toBeUndefined();
  });

  it("stops at quotes, angle brackets and whitespace", () => {
    const result = extractUrls('"https://a.example.com/x" <https://b.example.org/y> https://c.example.net/z');
    expect(result.matches.map((m) => m.value)).toEqual([
      "https://a.example.com/x",
      "https://b.example.org/y",
      "https://c.example.net/z",
    ]);
  });

  it("records a port tag", () => {
    const result = extractUrls("https://example.com:4443/a");
    expect(result.matches[0]?.tags).toContain("Port 4443");
  });

  it("ignores unsupported schemes and broken hosts", () => {
    expect(extractUrls("ssh://example.com gopher://example.com").matches).toEqual([]);
  });
});

describe("extractSchemelessUrls", () => {
  it("extracts host/path without inventing a scheme", () => {
    const text = "Exfil to files.blob.core.windows.net/exfil/data.zip";
    const result = extractSchemelessUrls(text);
    expect(result.matches.map((m) => m.value)).toEqual([
      "files.blob.core.windows.net/exfil/data.zip",
    ]);
    const host = result.hosts[0];
    expect(host?.value).toBe("files.blob.core.windows.net");
    expect(text.slice(host?.start, host?.end)).toBe("files.blob.core.windows.net");
  });

  it("keeps ports and trims trailing punctuation", () => {
    const result = extractSchemelessUrls("see example.com:8080/x.");
    expect(result.matches[0]?.value).toBe("example.com:8080/x");
    expect(result.matches[0]?.port).toBe(8080);
  });

  it("skips spans already claimed by a full URL", () => {
    const text = "see https://x.example.org/a/b/readme.md";
    const full = extractUrls(text);
    expect(extractSchemelessUrls(text, full.matches).matches).toEqual([]);
  });

  it("rejects hosts without a known TLD or without a path", () => {
    expect(extractSchemelessUrls("1.2.3.4/x localhost/x example.com").matches).toEqual([]);
  });
});
