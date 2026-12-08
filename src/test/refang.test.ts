import { describe, expect, it } from "vitest";
import { refang, refangText, toOriginalOffset, toOriginalSpan } from "../lib/refang";

describe("refang", () => {
  it("refangs every documented pattern", () => {
    const input =
      "hxxps://evil[.]example[.]com/a hXXp://x(.)y{.}z hxxp[:]//a[dot]b(dot)c " +
      "fxp://files[.]example[.]org user[@]example[.]com admin[at]example[.]net " +
      "ops(at)example[.]org host . name C:\\Windows\\x[://]y";
    const out = refang(input).text;
    expect(out).toContain("https://evil.example.com/a");
    expect(out).toContain("http://x.y.z");
    expect(out).toContain("http://a.b.c");
    expect(out).toContain("ftp://files.example.org");
    expect(out).toContain("user@example.com");
    expect(out).toContain("admin@example.net");
    expect(out).toContain("ops@example.org");
    expect(out).toContain("host.name");
    expect(out).toContain("C:\\Windows\\x://y");
  });

  it("handles uppercase HXXP and DOT", () => {
    expect(refangText("HXXPS://A[.]B[.]C")).toBe("https://A.B.C");
    expect(refangText("a[DOT]b")).toBe("a.b");
  });

  it("leaves normal text untouched", () => {
    const text = "Nothing to change here. Version 1.2.3 and 12:30:45 stay.";
    expect(refangText(text)).toBe(text);
  });

  it("does not collapse spaced dots in prose", () => {
    expect(refangText("end . Next sentence")).toBe("end . Next sentence");
    expect(refangText("evil . example . com")).toBe("evil.example.com");
  });

  it("maps refanged offsets back to the original text", () => {
    const input = "see hxxps://evil[.]example[.]net/x now";
    const ref = refang(input);
    const start = ref.text.indexOf("https://");
    const end = start + "https://evil.example.net/x".length;
    expect(input.slice(toOriginalOffset(ref, start), toOriginalOffset(ref, end))).toBe(
      "hxxps://evil[.]example[.]net/x",
    );
  });

  it("maps a span that starts after a replacement", () => {
    const input = "a[.]b.example.com";
    const ref = refang(input);
    const span = toOriginalSpan(ref, { start: 2, end: ref.text.length });
    expect(input.slice(span.start, span.end)).toBe("b.example.com");
  });

  it("keeps empty input empty", () => {
    expect(refangText("")).toBe("");
  });
});
