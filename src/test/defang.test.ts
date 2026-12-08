import { describe, expect, it } from "vitest";
import { defangValue, formatValue } from "../lib/defang";

describe("defangValue", () => {
  it("defangs the URL scheme and host only, never the path or query", () => {
    expect(defangValue("url", "https://evil.example.com/a?b=1.2")).toBe(
      "hxxps://evil[.]example[.]com/a?b=1.2",
    );
    expect(defangValue("url", "http://evil.example.org/")).toBe("hxxp://evil[.]example[.]org/");
    expect(defangValue("url", "ftp://files.example.net/x")).toBe("fxp://files[.]example[.]net/x");
    expect(
      defangValue("url", "https://198.51.100.23:8080/stage2.ps1?user=j.doe@contoso.com"),
    ).toBe("hxxps://198[.]51[.]100[.]23:8080/stage2.ps1?user=j.doe@contoso.com");
  });

  it("defangs the host of a schemeless URL", () => {
    expect(defangValue("url", "files.blob.core.windows.net/exfil/data.zip")).toBe(
      "files[.]blob[.]core[.]windows[.]net/exfil/data.zip",
    );
  });

  it("defangs domains, IPv4 and email addresses", () => {
    expect(defangValue("domain", "evil.example.com")).toBe("evil[.]example[.]com");
    expect(defangValue("ipv4", "198.51.100.23")).toBe("198[.]51[.]100[.]23");
    expect(defangValue("email", "billing@fabrikam-invoices.com")).toBe(
      "billing[@]fabrikam-invoices[.]com",
    );
  });

  it("leaves types without dots or @ unchanged", () => {
    expect(defangValue("sha256", "abc123")).toBe("abc123");
    expect(defangValue("registry", "HKLM\\Software\\X")).toBe("HKLM\\Software\\X");
    expect(defangValue("ipv6", "2001:db8::1")).toBe("2001:db8::1");
    expect(defangValue("cve", "CVE-2024-1234")).toBe("CVE-2024-1234");
  });
});

describe("formatValue", () => {
  it("switches between defanged and refanged", () => {
    const ioc = { type: "domain" as const, value: "example.com" };
    expect(formatValue(ioc, true)).toBe("example[.]com");
    expect(formatValue(ioc, false)).toBe("example.com");
  });
});
