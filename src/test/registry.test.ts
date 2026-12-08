import { describe, expect, it } from "vitest";
import { extractRegistryKeys, normaliseRegistryKey } from "../lib/registry";

describe("normaliseRegistryKey", () => {
  it("expands the short hives", () => {
    expect(normaliseRegistryKey("HKLM\\Software\\Run")).toBe("HKEY_LOCAL_MACHINE\\Software\\Run");
    expect(normaliseRegistryKey("HKCU\\Software\\Run")).toBe("HKEY_CURRENT_USER\\Software\\Run");
    expect(normaliseRegistryKey("HKCR\\x")).toBe("HKEY_CLASSES_ROOT\\x");
    expect(normaliseRegistryKey("HKU\\S-1-5-21\\x")).toBe("HKEY_USERS\\S-1-5-21\\x");
  });

  it("keeps unknown prefixes and trims trailing punctuation", () => {
    expect(normaliseRegistryKey("HKEY_LOCAL_MACHINE\\Software\\X, ")).toBe(
      "HKEY_LOCAL_MACHINE\\Software\\X",
    );
    expect(normaliseRegistryKey("notaregistry")).toBe("notaregistry");
  });
});

describe("extractRegistryKeys", () => {
  it("extracts keys with spaces in their path", () => {
    const text =
      "Key: HKLM\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Run\\ContosoSync\nnext";
    const matches = extractRegistryKeys(text);
    expect(matches[0]?.value).toBe(
      "HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Run\\ContosoSync",
    );
  });

  it("stops at a closing quote", () => {
    const matches = extractRegistryKeys('"HKCU\\Software\\Contoso\\Updater" was created');
    expect(matches[0]?.value).toBe("HKEY_CURRENT_USER\\Software\\Contoso\\Updater");
  });

  it("needs a hive prefix and a path", () => {
    expect(extractRegistryKeys("HKLM\\ HKLM Software\\Microsoft")).toEqual([]);
  });
});
