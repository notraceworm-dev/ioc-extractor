import { describe, expect, it } from "vitest";
import { appendTag, IOC_TYPES, iocId, TYPE_LABELS, TYPE_ORDER } from "../lib/types";

describe("types metadata", () => {
  it("covers every indicator type with a label and an order", () => {
    expect(IOC_TYPES).toHaveLength(14);
    expect(TYPE_ORDER).toEqual(IOC_TYPES);
    for (const type of IOC_TYPES) {
      expect(TYPE_LABELS[type]).toBeTruthy();
    }
  });
});

describe("iocId", () => {
  it("combines type and value", () => {
    expect(iocId({ type: "domain", value: "evil.example.com" })).toBe("domain:evil.example.com");
  });
});

describe("appendTag", () => {
  it("adds a tag once", () => {
    const ioc = { tags: [] as string[] };
    appendTag(ioc, "Benign");
    appendTag(ioc, "Benign");
    expect(ioc.tags).toEqual(["Benign"]);
  });
});
