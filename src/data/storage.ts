import { z } from "zod";
import { DEFAULT_BENIGN_DOMAINS } from "../lib/benign";
import { isValidDomain } from "../lib/domain";
import { DEFAULT_SETTINGS, type AppSettings, type LookbackDays } from "../lib/filters";

export const STORAGE_KEY = "ioc-extractor:settings:v1";
export const SCHEMA_VERSION = 1;

const lookbackSchema = z.union([z.literal(1), z.literal(7), z.literal(30), z.literal(90)]);

export const settingsSchema = z.object({
  benignList: z
    .array(z.string())
    .default([...DEFAULT_BENIGN_DOMAINS])
    .transform((list) => [...new Set(list.map((entry) => entry.trim().toLowerCase()).filter(isValidDomain))]),
  hideBenign: z.boolean().default(DEFAULT_SETTINGS.hideBenign),
  benignSubdomains: z.boolean().default(DEFAULT_SETTINGS.benignSubdomains),
  hidePrivate: z.boolean().default(DEFAULT_SETTINGS.hidePrivate),
  extractHosts: z.boolean().default(DEFAULT_SETTINGS.extractHosts),
  defang: z.boolean().default(DEFAULT_SETTINGS.defang),
  includeAmbiguousDomains: z.boolean().default(DEFAULT_SETTINGS.includeAmbiguousDomains),
  lookbackDays: lookbackSchema.default(DEFAULT_SETTINGS.lookbackDays),
  groupPlainList: z.boolean().default(DEFAULT_SETTINGS.groupPlainList),
});

const envelopeSchema = z.object({
  schemaVersion: z.number(),
  settings: settingsSchema,
});

export function defaultSettings(): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    benignList: [...DEFAULT_BENIGN_DOMAINS],
  };
}

export function loadSettings(storage: Storage | undefined = safeStorage()): AppSettings {
  if (!storage) return defaultSettings();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaultSettings();
    const parsed: unknown = JSON.parse(raw);
    const envelope = envelopeSchema.parse(parsed);
    if (envelope.schemaVersion > SCHEMA_VERSION) return defaultSettings();
    return { ...defaultSettings(), ...envelope.settings };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings: AppSettings, storage: Storage | undefined = safeStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: SCHEMA_VERSION, settings }),
    );
  } catch {
    // Storage can be unavailable (private mode, quota). The app keeps working.
  }
}

export function clearAllData(storage: Storage | undefined = safeStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function safeStorage(): Storage | undefined {
  try {
    if (typeof localStorage === "undefined") return undefined;
    return localStorage;
  } catch {
    return undefined;
  }
}

export function isLookbackDays(value: number): value is LookbackDays {
  return value === 1 || value === 7 || value === 30 || value === 90;
}
