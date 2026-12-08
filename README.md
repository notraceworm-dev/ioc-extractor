# IOC Extractor & Converter

A small, privacy-first SOC toolkit app that turns messy text — a threat-intel report, a Proofpoint/Defender alert, an email, a firewall log or a CSV — into a clean, deduplicated, correctly classified list of indicators of compromise. It is deliberately more careful than a naive regex: it refangs defanged indicators, validates IPv4/IPv6 and hashes, checks domains against the bundled IANA TLD list, tags private/reserved ranges with the exact reason, separates file names from collision-TLD domains, and filters known-benign infrastructure without hiding attacker subdomains such as `attacker.github.io`. Everything runs in the browser: no uploads, no analytics, no external requests.

## Features

- **14 indicator types** — IPv4 (with per-IP private/reserved classification and optional port), IPv6, domain, URL (with or without a scheme), email, MD5, SHA-1, SHA-256, SHA-512, CVE, MITRE ATT&CK technique, risky file name, Windows registry key and Bitcoin address (legacy + bech32).
- **Refanging** of `hxxp`/`hxxps`/`fxp`, `[.]`, `(.)`, `{.}`, `[dot]`, `(dot)`, ` . `, `[:]`, `[://]`, `[@]`, `[at]`, `(at)` and `\.` — while keeping the original defanged text and first line number for every indicator.
- **Noise control** — private/reserved IPs are tagged per RFC range; a built-in benign list of 66 domains (editable and persisted) hides Microsoft/Google/Apple and other common infrastructure, with an optional "subdomains of benign domains are benign" setting that is off by default.
- **Input** — large textarea, drag-and-drop or multi-file open (`.txt .log .csv .tsv .json .eml .md .html .xml`, 20 MB total), HTML/XML tag stripping, sample threat report, 300 ms auto-analysis, and a Web Worker with a progress bar for inputs over 200 KB (5 MB stays responsive).
- **Results table** — per-type counters, type filter, free-text search, sortable columns, select all/none/invert, highlighted context, defanged by default, per-row copy and external lookup links (VirusTotal, AbuseIPDB, Shodan, URLscan.io, MalwareBazaar, NVD, MITRE ATT&CK) that open in a new tab with `noopener noreferrer`.
- **Eight exports** — plain list, CSV (UTF-8 BOM), JSON, Microsoft Sentinel watchlist CSV, Splunk lookup CSV, KQL hunting query, SPL hunting query and a STIX 2.1 bundle with deterministic UUIDv5 ids. Every CSV text cell whose raw first character is `=`, `+`, `-`, `@`, tab or CR is prefixed with `'` before quoting, blocking spreadsheet formula injection (OWASP CSV Injection). Machine-readable formats (KQL, SPL, Sentinel, Splunk lookup, STIX) **always use real, refanged values** so hunts and blocklists actually match; the Defang switch applies to the table, Copy, plain list and general CSV. JSON carries both `value` (refanged) and `value_defanged`. The KQL/SPL lookback is selectable (1/7/30/90 days).
- **Settings** — all toggles (including “Include ambiguous file-extension domains in hunting and blocking exports”, off by default), the benign list and the lookback persist in `localStorage` under `ioc-extractor:settings:v1` with a schema version; "Reset settings" and "Clear all data" are provided. When the ambiguous-domain setting is off, `readme.md`-style domains stay in the table and human exports but are left out of KQL, SPL, Sentinel, Splunk lookup and STIX; the export panel shows how many were excluded.
- **Robust** — error boundary, friendly inline messages for unreadable files, hostile input treated as text (never HTML), and no runtime network requests.

## Screenshot

![IOC Extractor with the sample threat report loaded](docs/screenshot.png)

Real screenshot of the built app with the bundled fictional sample report loaded (`npm run preview`, 1440 × 1100).

## Quick start

```bash
npm install
npm run dev
```

Open the printed URL. Click **Load sample** to try it immediately.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) then build to `dist/` (relative `base`, so it works from any sub-path) |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint flat config (typescript-eslint + react-hooks) |
| `npm run typecheck` | `tsc -b --noEmit` |
| `npm test` | Vitest + Testing Library (jsdom) |
| `npm run coverage` | Vitest with V8 coverage; `src/lib` thresholds are 90 % lines/branches/functions/statements |

## Privacy

- **No network requests at runtime.** No analytics, no CDN fonts or scripts, no external APIs. The only outbound links are the lookup links you choose to click.
- Pasted text and files are read locally with `FileReader`; nothing is uploaded.
- The only persisted data is the settings object in `localStorage` (key `ioc-extractor:settings:v1`). **Clear all data** in Settings removes it.
- User input is rendered as text only — `dangerouslySetInnerHTML` is never used. URLs and domains are defanged (`hxxps://`, `example[.]com`) by default and are never turned into clickable links to the malicious target.
- CSV exports neutralise spreadsheet formula injection: a text cell that starts with `=`, `+`, `-`, `@`, tab or carriage return is prefixed with `'` before RFC 4180 quoting, so opening an export in Excel or LibreOffice cannot execute attacker-supplied formulas.
- Sample data is fictional: Contoso/Northwind-style organisations, `example.*` domains, documentation IP ranges and random hex hashes.

## Project structure

```
src/
  lib/            pure, unit-tested logic (no React)
    refang.ts     defang-aware scanner with exact original-offset mapping
    ipv4.ts ipv6.ts domain.ts url.ts email.ts hashes.ts cve.ts attack.ts
    filename.ts registry.ts bitcoin.ts
    extract.ts    orchestration, dedupe, line numbers and context
    filters.ts benign.ts defang.ts table.ts text.ts files.ts markup.ts
    lookup.ts clipboard.ts download.ts sha1.ts uuid.ts
    exports/      plain, CSV/Sentinel/Splunk, JSON, KQL, SPL, STIX 2.1
  data/           IANA TLD list, settings storage, sample report
  components/     top bar/footer, input, settings, results table, exports, empty/error states
  hooks/          extraction (debounce + Web Worker) and clipboard feedback
  workers/        extraction Web Worker and its message protocol
  test/           setup, fixtures and tests
docs/screenshot.png
```

Detection notes: defanging applies to the URL scheme and host only (paths and query strings stay readable), to domains and IPv4, and to email addresses (`billing[@]example[.]com`); IPv6, hashes, CVEs, ATT&CK IDs, registry keys, file names and Bitcoin addresses have nothing meaningful to defang. `fxp` is refanged to `ftp`. A token that follows a `/` is never treated as a domain, and a schemeless `host/path` is reported as a URL without inventing a scheme. STIX 2.1 has no native cyber-observable for CVEs, ATT&CK IDs or Bitcoin addresses, so those use `software:name`, `x-mitre-attack-pattern:x_mitre_id` and `x-bitcoin-address:value` respectively; all network/file observables use the standard STIX SCO patterns.

## Licence

MIT — see [LICENSE](LICENSE). Copyright SOC Toolkit contributors.
