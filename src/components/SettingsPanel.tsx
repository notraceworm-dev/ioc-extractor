import { RotateCcw, ShieldOff } from "lucide-react";
import { LOOKBACK_OPTIONS, type AppSettings, type LookbackDays } from "../lib/filters";
import { parseBenignList } from "../lib/benign";
import { InfoTip, Toggle } from "./Controls";

interface SettingsPanelProps {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  benignText: string;
  onBenignTextChange: (text: string) => void;
  onReset: () => void;
  onClearAllData: () => void;
}

export function SettingsPanel({
  settings,
  onChange,
  benignText,
  onBenignTextChange,
  onReset,
  onClearAllData,
}: SettingsPanelProps) {
  const parsedCount = parseBenignList(benignText).length;

  return (
    <section className="card" aria-labelledby="settings-heading">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="settings-heading" className="card-title mb-0">
          Settings
        </h2>
        <button type="button" className="btn btn-ghost text-xs" onClick={onReset}>
          <RotateCcw size={14} aria-hidden="true" />
          Reset settings
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Toggle
          id="setting-hide-benign"
          label="Hide known-benign"
          description="Hides domains, URLs and email addresses whose host is on the benign list."
          checked={settings.hideBenign}
          onChange={(value) => onChange({ hideBenign: value })}
        />
        <Toggle
          id="setting-hide-private"
          label="Hide private / reserved IPs"
          description="RFC 1918, loopback, link-local, CGNAT, documentation and multicast ranges."
          checked={settings.hidePrivate}
          onChange={(value) => onChange({ hidePrivate: value })}
        />
        <div>
          <Toggle
            id="setting-benign-subdomains"
            label="Treat subdomains of benign domains as benign"
            checked={settings.benignSubdomains}
            onChange={(value) => onChange({ benignSubdomains: value })}
          />
          <p className="mt-1 flex items-start gap-1 text-xs leading-relaxed text-muted">
            <InfoTip label="Why subdomains are off by default">
              Attackers host payloads on trusted parents. evil.blob.core.windows.net and
              attacker.github.io are real attacker infrastructure, so only exact matches are
              treated as benign unless you enable this.
            </InfoTip>
            <span>
              Off by default: <span className="font-mono">evil.blob.core.windows.net</span> and{" "}
              <span className="font-mono">attacker.github.io</span> are attacker infrastructure.
            </span>
          </p>
        </div>
        <Toggle
          id="setting-extract-hosts"
          label="Extract hosts from URLs and emails"
          description="Adds the URL host (domain or IP) and the email domain as their own indicators."
          checked={settings.extractHosts}
          onChange={(value) => onChange({ extractHosts: value })}
        />
        <Toggle
          id="setting-defang"
          label="Defang display and exports"
          description="Shows hxxps:// and [.] forms in the table, Copy, plain list and CSV. Hunting and blocking formats always use real values."
          checked={settings.defang}
          onChange={(value) => onChange({ defang: value })}
        />
        <Toggle
          id="setting-include-ambiguous"
          label="Include ambiguous file-extension domains in hunting and blocking exports"
          description="Off by default: readme.md, invoice.zip and similar are usually files. They stay in the table but are left out of KQL, SPL, Sentinel, Splunk lookup and STIX."
          checked={settings.includeAmbiguousDomains}
          onChange={(value) => onChange({ includeAmbiguousDomains: value })}
        />
        <div>
          <label htmlFor="setting-lookback" className="label">
            Hunting lookback (KQL / SPL)
          </label>
          <select
            id="setting-lookback"
            className="select"
            value={settings.lookbackDays}
            onChange={(event) => onChange({ lookbackDays: Number(event.target.value) as LookbackDays })}
          >
            {LOOKBACK_OPTIONS.map((days) => (
              <option key={days} value={days}>
                {days} day{days === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="benign-list" className="label">
          Known-benign domains — one per line ({parsedCount} valid)
        </label>
        <textarea
          id="benign-list"
          className="textarea text-xs"
          rows={6}
          spellCheck={false}
          value={benignText}
          onChange={(event) => onBenignTextChange(event.target.value)}
          aria-describedby="benign-help"
        />
        <p id="benign-help" className="mt-1 text-xs text-muted">
          Saved in this browser only. Entries are normalised (lower-case, no scheme or www).
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Toggle
          id="setting-group-plain"
          label="Group plain list by type"
          checked={settings.groupPlainList}
          onChange={(value) => onChange({ groupPlainList: value })}
        />
        <button type="button" className="btn btn-danger text-xs" onClick={onClearAllData}>
          <ShieldOff size={14} aria-hidden="true" />
          Clear all data
        </button>
      </div>
    </section>
  );
}
