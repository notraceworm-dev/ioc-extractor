import { describe, expect, it } from "vitest";
import { extractAttackTechniques } from "../lib/attack";

describe("extractAttackTechniques", () => {
  it("extracts techniques and sub-techniques", () => {
    const matches = extractAttackTechniques("T1566 and T1566.001 plus T1059.001");
    expect(matches.map((m) => m.value)).toEqual(["T1566", "T1566.001", "T1059.001"]);
  });

  it("does not match lowercase t or longer IDs", () => {
    expect(extractAttackTechniques("t1566 T12345 XT1234 T12345.001")).toEqual([]);
  });

  it("requires four digits", () => {
    expect(extractAttackTechniques("T123 T12345")).toEqual([]);
  });
});
