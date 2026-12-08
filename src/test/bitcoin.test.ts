import { describe, expect, it } from "vitest";
import { extractBitcoinAddresses, isValidBitcoinAddress } from "../lib/bitcoin";

const LEGACY = "1ContosoRansom7xQ2mZ9vK4pL8nT3wYb";
const BECH32 = "bc1qpzry9x8gf2tvdw0s3jn54khce6mua7lqpzry9x";

describe("isValidBitcoinAddress", () => {
  it("accepts legacy and bech32 addresses", () => {
    expect(isValidBitcoinAddress(LEGACY)).toBe(true);
    expect(isValidBitcoinAddress(BECH32)).toBe(true);
    expect(isValidBitcoinAddress(BECH32.toUpperCase())).toBe(true);
  });

  it("rejects bad characters, lengths and mixed-case bech32", () => {
    expect(isValidBitcoinAddress(`1${"0".repeat(30)}`)).toBe(false);
    expect(isValidBitcoinAddress("1ShortAddress")).toBe(false);
    expect(isValidBitcoinAddress(`bc1${"q".repeat(30)}`)).toBe(false);
    expect(isValidBitcoinAddress(`bc1${"q".repeat(38)}B`)).toBe(false);
    expect(isValidBitcoinAddress("bc1b")).toBe(false);
  });
});

describe("extractBitcoinAddresses", () => {
  it("extracts both address families without duplicates", () => {
    const matches = extractBitcoinAddresses(`pay ${LEGACY} or ${BECH32} or ${BECH32}`);
    expect(matches.map((m) => m.value)).toEqual([LEGACY, BECH32, BECH32]);
  });

  it("ignores lookalike words", () => {
    expect(extractBitcoinAddresses("nothing 1to3andsoon btc1xx")).toEqual([]);
  });

  it("does not match inside a longer alphanumeric token", () => {
    expect(extractBitcoinAddresses(`x${LEGACY}`)).toEqual([]);
  });
});
