import { describe, expect, it, vi } from "vitest";
import {
  clearAllData,
  defaultSettings,
  isLookbackDays,
  loadSettings,
  safeStorage,
  saveSettings,
  SCHEMA_VERSION,
  STORAGE_KEY,
} from "../data/storage";
import { DEFAULT_BENIGN_DOMAINS } from "../lib/benign";

describe("settings storage", () => {
  it("returns defaults when nothing is stored", () => {
    const settings = loadSettings();
    expect(settings.benignList).toContain("microsoft.com");
    expect(settings.hideBenign).toBe(true);
    expect(settings.benignSubdomains).toBe(false);
    expect(settings.lookbackDays).toBe(30);
  });

  it("round-trips a saved configuration", () => {
    const settings = {
      ...defaultSettings(),
      hideBenign: false,
      defang: false,
      includeAmbiguousDomains: true,
      lookbackDays: 7 as const,
      benignList: ["evil.example.com"],
    };
    saveSettings(settings);
    expect(loadSettings()).toEqual(settings);
  });

  it("defaults ambiguous-domain inclusion to off and persists it", () => {
    expect(loadSettings().includeAmbiguousDomains).toBe(false);
    saveSettings({ ...defaultSettings(), includeAmbiguousDomains: true });
    expect(loadSettings().includeAmbiguousDomains).toBe(true);
  });

  it("writes a schema version", () => {
    saveSettings(defaultSettings());
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? "{}")).toMatchObject({ schemaVersion: SCHEMA_VERSION });
  });

  it("falls back on corrupt JSON and unknown schema versions", () => {
    window.localStorage.setItem(STORAGE_KEY, "{not json");
    expect(loadSettings().lookbackDays).toBe(30);
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: 99, settings: { hideBenign: false } }),
    );
    expect(loadSettings().hideBenign).toBe(true);
  });

  it("fills in missing fields and filters invalid benign entries", () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        settings: { hidePrivate: false, benignList: ["ok.example.com", "bad entry", "ok.example.com"] },
      }),
    );
    const settings = loadSettings();
    expect(settings.hidePrivate).toBe(false);
    expect(settings.benignList).toEqual(["ok.example.com"]);
    expect(settings.benignList).not.toContain("ok.example.com\n");
  });

  it("keeps the default benign list when the field is absent", () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, settings: {} }));
    expect(loadSettings().benignList).toEqual([...DEFAULT_BENIGN_DOMAINS]);
  });

  it("clears all data", () => {
    saveSettings(defaultSettings());
    clearAllData();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("degrades gracefully without storage", () => {
    expect(loadSettings(undefined).hideBenign).toBe(true);
    expect(() => saveSettings(defaultSettings(), undefined)).not.toThrow();
    expect(() => clearAllData(undefined)).not.toThrow();
    expect(safeStorage()).toBe(window.localStorage);
  });

  it("ignores storage write failures (quota or private mode)", () => {
    const throwing = {
      getItem: vi.fn(() => null),
      setItem: vi.fn(() => {
        throw new Error("quota");
      }),
      removeItem: vi.fn(() => {
        throw new Error("denied");
      }),
    } as unknown as Storage;
    expect(() => saveSettings(defaultSettings(), throwing)).not.toThrow();
    expect(() => clearAllData(throwing)).not.toThrow();
  });

  it("validates lookback values", () => {
    expect(isLookbackDays(30)).toBe(true);
    expect(isLookbackDays(14)).toBe(false);
  });
});
