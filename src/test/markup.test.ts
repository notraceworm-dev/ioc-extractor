import { describe, expect, it } from "vitest";
import { fileExtension, shouldStripMarkup, stripMarkup } from "../lib/markup";

describe("stripMarkup", () => {
  it("removes scripts, styles and tags without executing anything", () => {
    const html =
      '<div><script>alert("x")</script><style>body{color:red}</style>' +
      "<p>Host 198.51.100.9 and hxxp://evil[.]example</p></div>";
    const text = stripMarkup(html);
    expect(text).not.toContain("alert");
    expect(text).not.toContain("color:red");
    expect(text).not.toContain("<p>");
    expect(text).toContain("198.51.100.9");
    expect(text).toContain("hxxp://evil[.]example");
  });

  it("drops comments and decodes the common entities", () => {
    const text = stripMarkup("<!-- secret --><p>a &amp; b &lt;c&gt; &quot;d&quot; &#39;e&#39;</p>");
    expect(text).not.toContain("secret");
    expect(text).toContain('a & b <c> "d" \'e\'');
  });

  it("handles nested-looking tags and multi-line xml", () => {
    const xml = "<root>\n<host>2001:db8::1</host>\n<name>example.com</name>\n</root>";
    const text = stripMarkup(xml);
    expect(text).toContain("2001:db8::1");
    expect(text).toContain("example.com");
    expect(text).not.toContain("<host>");
  });

  it("leaves plain text mostly intact", () => {
    expect(stripMarkup("plain   text\n\n\n\nend")).toBe("plain text\n\nend");
  });
});

describe("file helpers", () => {
  it("reads extensions case-insensitively", () => {
    expect(fileExtension("Report.HTML")).toBe("html");
    expect(fileExtension("noext")).toBe("");
  });

  it("flags markup files", () => {
    expect(shouldStripMarkup("alert.html")).toBe(true);
    expect(shouldStripMarkup("export.xml")).toBe(true);
    expect(shouldStripMarkup("data.json")).toBe(false);
  });
});
