import { isBenignIoc, DEFAULT_BENIGN_DOMAINS } from "./benign";
import type { Ioc } from "./types";
import type { LookbackDays } from "./exports/kql";

export type { LookbackDays };

export interface AppSettings {
  benignList: string[];
  hideBenign: boolean;
  benignSubdomains: boolean;
  hidePrivate: boolean;
  extractHosts: boolean;
  defang: boolean;
  /** Off by default: readme.md and similar file-extension "domains". */
  includeAmbiguousDomains: boolean;
  lookbackDays: LookbackDays;
  groupPlainList: boolean;
}

export const LOOKBACK_OPTIONS: readonly LookbackDays[] = [1, 7, 30, 90];

export function lookbackLabel(days: LookbackDays): string {
  return `${days} day${days === 1 ? "" : "s"}`;
}

export const DEFAULT_SETTINGS: AppSettings = {
  benignList: [...DEFAULT_BENIGN_DOMAINS],
  hideBenign: true,
  benignSubdomains: false,
  hidePrivate: true,
  extractHosts: true,
  defang: true,
  includeAmbiguousDomains: false,
  lookbackDays: 30,
  groupPlainList: false,
};

export interface FilterOptions {
  hideBenign: boolean;
  hidePrivate: boolean;
  benignSubdomains: boolean;
  benignList: readonly string[];
}

export interface FilterResult {
  visible: Ioc[];
  hiddenBenign: Ioc[];
  hiddenPrivate: Ioc[];
}

/**
 * Partition indicators into visible / hidden-benign / hidden-private. Benign
 * takes precedence so an indicator is counted in exactly one hidden bucket.
 */
export function applyFilters(iocs: readonly Ioc[], options: FilterOptions): FilterResult {
  const visible: Ioc[] = [];
  const hiddenBenign: Ioc[] = [];
  const hiddenPrivate: Ioc[] = [];
  for (const ioc of iocs) {
    const benign =
      options.hideBenign &&
      isBenignIoc(ioc, options.benignList, options.benignSubdomains);
    if (benign) {
      hiddenBenign.push(ioc);
      continue;
    }
    if (options.hidePrivate && ioc.reserved) {
      hiddenPrivate.push(ioc);
      continue;
    }
    visible.push(ioc);
  }
  return { visible, hiddenBenign, hiddenPrivate };
}
