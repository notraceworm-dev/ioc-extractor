import { describe, expect, it } from "vitest";
import { defangValue, formatValue } from "../lib/defang";

describe("defangValue", () => {
  it("defangs URLs and their scheme", () => {
    expect(defangValue("url", "https://evil.example.com/a?b=1.2")).toBe(
      "hxxps://evil[.]example[.]com/a?b=1[.]2",
    );
    expect(defangValue("url", "http://evil.example.org/")).toBe("hxxp://evil[.]example[.]org/");
    expect(defangValue("url", "ftp://files.example.net/x")).toBe("fxp://files[.]example[.]net/x");
  });

  it("defangs domains, IPv4 and email addresses", () => {
    expect(defangValue("domain", "evil.example.com")).toBe("evil[.]example[.]com");
    expect(defangValue("ipv4", "198.51.100.23")).toBe("198[.]51[.]100[.]23");
    expect(defangValue("email", "user@example.com")).toBe("user[at]example[.]com");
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
