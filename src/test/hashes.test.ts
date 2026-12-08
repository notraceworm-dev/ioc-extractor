import { describe, expect, it } from "vitest";
import { extractHashes, hashTypeForLength } from "../lib/hashes";

const MD5 = "4a1f9c3e7b2d8065af4c1e9b7d2f6a83";
const SHA1 = "c1a2b3d4e5f60718293a4b5c6d7e8f9012345678";
const SHA256 = "9f2c1d7e4b8a6c0d3e5f7a9b1c2d4e6f8a0b1c3d5e7f9a0b2c4d6e8f0a1b3c5d";
const SHA512 = SHA256.repeat(2);

describe("hashTypeForLength", () => {
  it("maps the four supported lengths", () => {
    expect(hashTypeForLength(32)).toBe("md5");
    expect(hashTypeForLength(40)).toBe("sha1");
    expect(hashTypeForLength(64)).toBe("sha256");
    expect(hashTypeForLength(128)).toBe("sha512");
    expect(hashTypeForLength(33)).toBeNull();
  });
});

describe("extractHashes", () => {
  it("extracts all four hash types and lowercases them", () => {
    const text = `MD5 ${MD5.toUpperCase()} SHA1 ${SHA1} SHA256 ${SHA256} SHA512 ${SHA512}`;
    const matches = extractHashes(text);
    expect(matches.map((m) => m.type)).toEqual(["md5", "sha1", "sha256", "sha512"]);
    expect(matches[0]?.value).toBe(MD5);
  });

  it("rejects wrong lengths and hex inside longer runs", () => {
    const text = [
      "31 chars a3f1c9e7b5d2486c0f1a2b3c4d5e6f7",
      "33 chars a3f1c9e7b5d2486c0f1a2b3c4d5e6f7aa",
      "65 chars " + SHA256 + "a",
      "long run " + SHA512 + "ff",
    ].join("\n");
    expect(extractHashes(text)).toEqual([]);
  });

  it("rejects strings made of one repeated character", () => {
    expect(extractHashes("0".repeat(64))).toEqual([]);
    expect(extractHashes("a".repeat(32))).toEqual([]);
  });

  it("rejects GUIDs in dashed form", () => {
    expect(extractHashes("b6f4f0a2-3c1d-4e5f-9a7b-8c2d1e0f9a3b")).toEqual([]);
  });

  it("rejects the undashed form when the dashed GUID appears in the text", () => {
    const undashed = "b6f4f0a23c1d4e5f9a7b8c2d1e0f9a3b";
    expect(extractHashes(undashed)).toHaveLength(1);
    expect(extractHashes(`${undashed}\nb6f4f0a2-3c1d-4e5f-9a7b-8c2d1e0f9a3b`)).toEqual([]);
  });

  it("rejects a 32-hex token labelled as a GUID", () => {
    expect(extractHashes(`GUID: ${MD5}`)).toEqual([]);
    expect(extractHashes(`uuid=${MD5}`)).toEqual([]);
  });

  it("does not match a hash embedded in a hex-looking word", () => {
    expect(extractHashes(`f${MD5}f`)).toEqual([]);
  });

  it("keeps surrounding punctuation out of the value", () => {
    const matches = extractHashes(`(${SHA256}).`);
    expect(matches[0]?.value).toBe(SHA256);
  });
});
