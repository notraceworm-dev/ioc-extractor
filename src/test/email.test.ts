import { describe, expect, it } from "vitest";
import { extractEmails, isValidEmail } from "../lib/email";

describe("isValidEmail", () => {
  it.each([
    "analyst@example.com",
    "first.last+tag@sub.example.co.uk",
    "a_b-c@example.org",
  ])("accepts %s", (value) => expect(isValidEmail(value)).toBe(true));

  it.each([
    "@example.com",
    "user@",
    "user@example.invalidtld",
    "user..name@example.com",
    ".user@example.com",
    "user.@example.com",
    "user name@example.com",
    "user@example",
    "user@@example.com",
  ])("rejects %s", (value) => expect(isValidEmail(value)).toBe(false));
});

describe("extractEmails", () => {
  it("extracts and lowercases only the domain", () => {
    const text = "Mail Accounts-Payable@Example.ORG now";
    const result = extractEmails(text);
    expect(result.matches[0]?.value).toBe("Accounts-Payable@example.org");
    expect(result.matches[0]?.domain).toBe("example.org");
    const domainStart = text.indexOf("Example.ORG");
    expect(result.domainRefs).toEqual([{ start: domainStart, end: domainStart + "Example.ORG".length }]);
  });

  it("honours skip spans", () => {
    const text = "x a@example.com b@example.org";
    const start = text.indexOf("a@example.com");
    const result = extractEmails(text, [{ start, end: start + "a@example.com".length }]);
    expect(result.matches.map((m) => m.value)).toEqual(["b@example.org"]);
  });

  it("ignores addresses with invalid TLDs", () => {
    expect(extractEmails("user@example.notatld").matches).toEqual([]);
  });

  it("ignores addresses without a valid dotted domain", () => {
    expect(extractEmails("a@b and c@d.e").matches).toEqual([]);
  });
});
