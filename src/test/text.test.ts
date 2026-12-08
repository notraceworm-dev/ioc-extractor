import { describe, expect, it } from "vitest";
import { buildLineStarts, lineNumberAt, makeContext, splitContext } from "../lib/text";

describe("buildLineStarts", () => {
  it("handles LF, CRLF and a single line", () => {
    expect(buildLineStarts("a\nb\nc")).toEqual([0, 2, 4]);
    expect(buildLineStarts("a\r\nb\r\nc")).toEqual([0, 3, 6]);
    expect(buildLineStarts("only")).toEqual([0]);
    expect(buildLineStarts("")).toEqual([0]);
  });
});

describe("lineNumberAt", () => {
  const starts = buildLineStarts("line1\nline2\nline3");

  it("returns 1-based line numbers", () => {
    expect(lineNumberAt(starts, 0)).toBe(1);
    expect(lineNumberAt(starts, 5)).toBe(1);
    expect(lineNumberAt(starts, 6)).toBe(2);
    expect(lineNumberAt(starts, 12)).toBe(3);
    expect(lineNumberAt(starts, 999)).toBe(3);
  });
});

describe("makeContext", () => {
  it("keeps the match and marks truncation", () => {
    const text = `${"a".repeat(200)}NEEDLE${"b".repeat(200)}`;
    const start = text.indexOf("NEEDLE");
    const context = makeContext(text, start, start + 6);
    expect(context).toContain("NEEDLE");
    expect(context.startsWith("…")).toBe(true);
    expect(context.endsWith("…")).toBe(true);
    expect(context.replace(/…/g, "").length).toBeLessThanOrEqual(120);
  });

  it("flattens line breaks", () => {
    const text = "first line\nsecond line with 198.51.100.7 inside\nthird";
    const start = text.indexOf("198.51.100.7");
    const context = makeContext(text, start, start + 11, 40);
    expect(context).not.toContain("\n");
    expect(context).toContain("198.51.100.7");
  });

  it("handles short input without padding", () => {
    expect(makeContext("1.2.3.4", 0, 7)).toBe("1.2.3.4");
  });
});

describe("splitContext", () => {
  it("splits around the needle", () => {
    expect(splitContext("abc NEEDLE xyz", "NEEDLE")).toEqual({
      before: "abc ",
      match: "NEEDLE",
      after: " xyz",
    });
  });

  it("returns the whole text when the needle is missing", () => {
    expect(splitContext("abc", "zzz")).toEqual({ before: "abc", match: "", after: "" });
    expect(splitContext("abc", "")).toEqual({ before: "abc", match: "", after: "" });
  });
});
