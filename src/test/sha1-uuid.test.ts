import { describe, expect, it } from "vitest";
import { sha1Bytes, toHex } from "../lib/sha1";
import { uuidV5 } from "../lib/uuid";

const enc = new TextEncoder();

describe("sha1Bytes", () => {
  it("matches FIPS 180-4 test vectors", () => {
    expect(toHex(sha1Bytes(enc.encode("abc")))).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(toHex(sha1Bytes(new Uint8Array()))).toBe("da39a3ee5e6b4b0d3255bfef95601890afd80709");
    expect(toHex(sha1Bytes(enc.encode("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")))).toBe(
      "84983e441c3bd26ebaae4aa1f95129e5e54670f1",
    );
  });

  it("handles input spanning many blocks", () => {
    const hash = toHex(sha1Bytes(enc.encode("a".repeat(1000))));
    expect(hash).toHaveLength(40);
    expect(hash).toBe("291e9a6c66994949b57ba5e650361e98fc36b1ba");
  });
});

describe("uuidV5", () => {
  it("matches the RFC 4122 DNS namespace example", () => {
    expect(uuidV5("6ba7b810-9dad-11d1-80b4-00c04fd430c8", "www.example.com")).toBe(
      "2ed6657d-e927-568b-95e1-2665a8aea6a2",
    );
  });

  it("is stable and sets version/variant bits", () => {
    const first = uuidV5("6ba7b810-9dad-11d1-80b4-00c04fd430c8", "indicator|ipv4|1.2.3.4");
    expect(first).toBe(uuidV5("6ba7b810-9dad-11d1-80b4-00c04fd430c8", "indicator|ipv4|1.2.3.4"));
    expect(first[14]).toBe("5");
    expect(["8", "9", "a", "b"]).toContain(first[19]);
  });

  it("rejects an invalid namespace", () => {
    expect(() => uuidV5("not-a-uuid", "x")).toThrow(/Invalid UUID/);
  });
});
