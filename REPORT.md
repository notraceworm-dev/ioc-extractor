# IOC Extractor & Converter build report

## What was built

A complete Vite + React 18 + TypeScript (strict) app for the SOC Toolkit that extracts, classifies, deduplicates and converts indicators of compromise from pasted text, dropped files or opened files, entirely in the browser.

- `src/lib/` holds all pure logic: a one-pass refang scanner that maps refanged offsets back to the exact original text; extractors for IPv4 (with port and per-range private/reserved tagging), IPv6, domains against the bundled IANA TLD list, URLs with or without a scheme, email, MD5/SHA-1/SHA-256/SHA-512 (with GUID, all-one-character and longer-hex-run exclusions), CVE, MITRE ATT&CK, risky file names, registry keys and Bitcoin addresses; dedupe with occurrence counts, first line and 120-character context; benign/private partitioning; defanging; table sorting/search; and eight export generators (plain, CSV, JSON, Sentinel watchlist CSV, Splunk lookup CSV, KQL, SPL, STIX 2.1 with deterministic UUIDv5 IDs). Tokens that follow a `/` are never domains; a schemeless `host/path` becomes a URL without inventing a scheme.
- The UI follows the shared theme: top bar with `ScanSearch`, name, "SOC Toolkit", privacy badge and Source placeholder; 1400 px content area with `px-6`; footer text; dark-only; tokens only; text + colour badges.
- Input panel with auto-analysis 300 ms after typing, multi-file open and drag-and-drop (20 MB total), type allow-list, HTML/XML tag stripping, file chips with remove, sample report, clear, inline file errors and a progress bar. Inputs over 200 KB run in a Web Worker so the UI stays responsive; inputs over 300,000 characters are kept in memory but shown in a short read-only editor preview (see deviations).
- Results: per-type counters that filter, "N hidden — known benign / private" with Reveal, search, sortable columns, select all/none/invert, highlighted context rendered as text, defanged values by default, copy with "Copied" confirmation, and lookup menus that open new tabs with `noopener noreferrer`.
- Settings: hide-benign, benign-subdomain rule (off by default, with visible explanation), hide private/reserved, extract hosts, defang, include ambiguous file-extension domains in hunting/blocking exports (off by default), KQL/SPL lookback, editable benign list, group plain list, reset settings and clear all data. Persisted in `localStorage` under `ioc-extractor:settings:v1` with a `schemaVersion`, validated with zod.
- Error boundary, no runtime network requests, no `dangerouslySetInnerHTML`, and a real screenshot in `docs/screenshot.png`.

## Acceptance checklist

- [x] **All indicator types in section 2, with the stated rules, each tested.** 14 types implemented in separate tested modules; private/reserved reasons for every listed IPv4/IPv6 range; ports recorded; GUID/all-one-character/long-hex-run exclusions; CVE year bounds and ATT&CK word boundaries; file-name vs collision-TLD ambiguity.
- [x] **Refanging handles every pattern listed.** `hxxp`, `hxxps`, `hXXp`, `fxp` (→ `ftp`), `[.]`, `(.)`, `{.}`, `[dot]`, `(dot)`, spaced ` . `, `[:]`, `[://]`, `[@]`, `[at]`, `(at)`, `\.`; one test per pattern plus offset-mapping tests.
- [x] **The `noise.txt` fixture yields no false positives.** It produces exactly one indicator, `readme.md`, which is explicitly allowed and tagged "Possible file name" (the brief's own collision rule). Versions, GUIDs (dashed and undashed), MACs, timestamps, 31/65-character hex, `1.2.3.4.5`, `10.0.19045.1234` and `invoice.pdf` produce nothing.
- [x] **Benign and private filters work with "N hidden" reveal; the subdomain setting behaves as described.** Default benign list (66 entries, editable/persisted); exact match by default; `login.microsoftonline.com`-style subdomains only benign when enabled; filters partition into benign then private and the UI reveals each bucket with "Hide again".
- [x] **Results table: filter, search, sort, select, copy, lookup links (correct URLs, new tab, noopener).** Covered by component tests and a live browser check; `rel="noopener noreferrer"` on every lookup and the Source link.
- [x] **Defang/refang switch affects the display and every export.** Display, Copy, plain list and general CSV honour the switch. Per supervisor review round 1, machine-readable formats (KQL, SPL, Sentinel watchlist, Splunk lookup, STIX) are always refanged so a real SIEM matches; JSON carries both `value` (refanged) and `value_defanged`. URL defanging covers the scheme and host only; email uses `[@]`. Tests prove each mode.
- [x] **All 8 exports work, with tests for CSV escaping, KQL/SPL output and STIX patterns.** CSV (BOM + CRLF + RFC 4180 quoting), JSON, plain list (optional grouping), Sentinel watchlist CSV, Splunk lookup CSV, KQL per type with `Timestamp > ago(Nd)`, SPL per type with `earliest=-Nd` and `stats count`, STIX bundle with version 5 UUIDs and escaping of `\` and `'`. Every CSV text cell whose raw first character is `=`, `+`, `-`, `@`, tab or CR is prefixed with `'` before quoting (OWASP CSV Injection); each trigger is tested in all three CSV generators.
- [x] **Files: open and drag-drop of several files, HTML stripping, a 20 MB limit with a message.** Shared handler for input and drop, extension allow-list, per-file and total size checks with friendly inline errors, script/style/tag/entity stripping for `.html`/`.xml`, chips with sizes and removal.
- [x] **A 5 MB paste completes in a worker without freezing; a progress indicator is shown.** Browser check: 5,242,900-character paste, input handler 72 ms, UI responsive, progress bar shown ("Analyzing in a Web Worker — …", 0–100 %), extraction finished in 1.65 s in the worker. (See the editor-preview deviation below.)
- [x] **Settings persist across reload; reset works.** Component test toggles a setting, unmounts/remounts, verifies persistence, then resets; "Clear all data" removes the storage key.
- [x] **STANDARDS.md fully met (theme, privacy, accessibility, tests ≥90 %, README, git, REPORT.md).** Theme file copied unchanged and imported; tokens/component classes used; no runtime network; error boundary; every input labelled; keyboard-usable controls with visible focus; `src/lib` coverage 99.59 % lines / 94.35 % branches; README, LICENSE, `.gitignore`, screenshot, git commits; this report.

## Commands and results

```
$ npm run lint
> eslint .
(no output — exit 0)

$ npm run typecheck
> tsc -b --noEmit
(no output — exit 0)

$ npm test
 Test Files  37 passed (37)
      Tests  407 passed (407)

$ npm run coverage
 % Coverage report from v8
 lib           |    98.4 |    94.35 |    99.1 |   99.59 |
 lib/exports   |     100 |    98.85 |     100 |     100 |
=============================== Coverage summary ================================
Statements   : 98.66% ( 1032/1046 )
Branches     : 95.02% ( 554/583 )
Functions    : 99.36% ( 157/158 )
Lines        : 99.65% ( 875/878 )
================================================================================
(thresholds: 90 % lines/branches/functions/statements for src/lib — pass)

$ npm run build
vite v7.3.8 building client environment for production...
✓ 2280 modules transformed.
dist/index.html                           1.02 kB │ gzip:  0.61 kB
dist/assets/extract.worker-CRp6Rl7J.js   27.64 kB
dist/assets/index-BWxYQFMY.css           19.96 kB │ gzip:  5.06 kB
dist/assets/index-couQaiaN.js           290.73 kB │ gzip: 92.82 kB
✓ built in 8.75s
```

Browser verification (`npm run preview` on an OS-assigned port, Chrome): page loads, no console errors or unhandled rejections, only the app's own JS/CSS resources requested (`performance.getEntriesByType('resource')` shows no external origins). Round-1 input with Defang ON still gives host-only defanging (`45[.]155[.]205[.]233`, `hxxps://evil[.]example-bad[.]org/x.php`, `billing[@]fabrikam-invoices[.]com`, `data.zip` as a file name and not a domain), copied KQL is real and scheme-less where required, and the sample report loads 22 visible / 32 extracted rows. Round 2: downloading the general CSV for `=HYPERLINK("http://x.example-bad.com","click") evil.example-bad.org` produced a context cell beginning `"'=HYPERLINK(""http://x.example-bad.com"",""click"") ..."` (prefixed then quoted). With `see README.md and evil.example-bad.com`, the table shows `readme[.]md` tagged Ambiguous, the panel reports “1 ambiguous domain excluded from hunting and blocking exports (setting)”, copied KQL omits `readme.md`; after enabling the setting the notice disappears, the table still shows the row and copied KQL includes `readme.md`. The screenshot in `docs/screenshot.png` was captured from this build.

## Known gaps or deviations

1. **Large-input editor preview.** Chromium's textarea layout blocks the main thread for several seconds on a 5 MB value, regardless of the worker. To meet the "no freeze" requirement, inputs over 300,000 characters are fully retained in memory and analyzed/exported, but the textarea shows the first 4,000 characters read-only with an explanatory notice. Users clear the input to paste something else. This is the only way found to keep the tab responsive; extraction correctness and the worker/progress requirement are unaffected.
2. **STIX mappings for non-observable types.** STIX 2.1 has no native cyber-observable for CVEs, ATT&CK IDs or Bitcoin addresses. Those use `software:name`, `x-mitre-attack-pattern:x_mitre_id` and `x-bitcoin-address:value`; all network/file/hash/registry/file-name indicators use standard SCO patterns. This is stated in the README and the export panel.
3. **Defanging scope.** URLs are defanged on the scheme and host only — paths and query strings stay readable (`hxxps://evil[.]example/stage2.ps1?user=j.doe@example.com`). Emails use `[@]`; domains and IPv4 use `[.]`. IPv6, hashes, CVEs, ATT&CK IDs, registry keys, file names and Bitcoin addresses are unchanged because defanging them is not meaningful. Machine formats are always refanged by design (supervisor round 1), and JSON carries both forms; lookups always use the refanged value.
4. **GUID handling.** Dashed GUIDs never match hashes (segment lengths are too short). An undashed 32-hex GUID is indistinguishable from an MD5, so it is excluded only when the same value appears in dashed form in the text or is labelled `GUID`/`UUID`; a bare 32-hex GUID with no such context is reported as an MD5.
5. **`fxp` interpretation.** Refanged to `ftp` (the mnemonic form of `ftp`), not `http`.
6. **Benign list size.** 66 entries rather than "around 40" — includes the required set plus common cloud/CDN/vendor and toolkit domains.
7. **HTML stripping** is a text transform (scripts/styles/tags removed, common entities decoded), not a DOM parse, so that no markup can execute.
8. **KQL CVE query** uses `DeviceTvmSoftwareVulnerabilities`, which has no timestamp column; the query carries a comment explaining that no `ago()` filter applies. All other KQL blocks and every SPL block include the selected lookback.
9. **`npm install` output** warns that npm 11 has not approved esbuild's postinstall script; the install and builds work (esbuild's platform binary package is present).
10. **CSV injection prefixing applies to text cells only.** Values, tags, contexts, descriptions and labels are prefixed when their raw first character is a trigger; numeric columns (`count`, `first_line`, timestamps) are generated by the app and left as numbers, per the requirement. A value that legitimately begins with `-` gains a leading apostrophe in CSV; Excel hides it, plain-text viewers show it.
11. **Ambiguous file-extension domains.** `readme.md`, `invoice.zip` and similar are still extracted and visible in the table/human exports (plain list, CSV, JSON) with their tag; the default-off setting excludes them only from KQL, SPL, Sentinel watchlist, Splunk lookup and STIX. The panel shows the excluded count. Enabling the setting includes them everywhere.

## Supervisor review round 1

All five items were addressed and re-verified:

1. **Machine-readable exports never defanged — fixed.** `ExportRow` now always carries the real `value` plus a separate `valueDefanged`. KQL, SPL, Sentinel watchlist, Splunk lookup and STIX builders consume only the real value; the table, Copy, plain list and general CSV use the switch via `displayValue`; JSON emits `value` and `value_defanged`. The export panel states that hunting/blocking formats always use real values and why. New `src/test/exports-refang.test.ts` proves KQL/SPL/Sentinel/Splunk/STIX contain `45.155.205.233` etc. with no `[.]`/`[@]` when defang is on, and that plain list/CSV are defanged.
2. **URL path segments no longer extracted as domains — fixed.** The domain candidate regex has a `/` and `\` lookbehind; `extractSchemelessUrls` recognises `host/path` (valid TLD) as a URL without inventing a scheme; the filename extractor keeps collision-TLD tokens (`data.zip`, `setup.exe`) when they follow a path separator. Tests: `files.blob.core.windows.net/exfil/data.zip` → URL + host domain + `data.zip` file name, no `data.zip` domain; `example.com/download/setup.exe` → URL + domain + file name; `https://x.example.org/a/b/readme.md` → no `readme.md` domain.
3. **Defang only the URL host; email uses `[@]` — fixed.** `defangUrl` replaces the scheme (`hxxp`/`hxxps`/`fxp`) and dots in the authority only, leaving path/query untouched, including schemeless URLs. Emails defang as `billing[@]fabrikam-invoices[.]com`; `[at]` and `[@]` still refang on input. Tests updated in `defang.test.ts` and the browser check.
4. **KQL quality improvements — fixed.** URL block now has `url_iocs` (full, for `EmailUrlInfo.Url` and `UrlClickEvents.Url`) and `url_path_iocs` (scheme-less, for `DeviceNetworkEvents.RemoteUrl has_any`); domain block adds `DnsEvents | where TimeGenerated > ago(Nd) | where Name in~ (domain_iocs)`; email block adds `email_domain_iocs` and `SenderFromDomain in~`; headers read `Generated YYYY-MM-DD HH:MM UTC`. Tests cover each.
5. **Verification and server hygiene — done.** Lint, typecheck, 374 tests, coverage (lib 99.59 % lines / 94.35 % branches) and build all pass. Browser check used the exact supervisor input with Defang ON: table value `45[.]155[.]205[.]233`, path untouched, `data.zip` as file name (not domain), and copied KQL containing `"45.155.205.233"` and the schemeless URL with no `[.]`. The preview server was started with `--port 0` (OS-assigned 58896) and terminated; the port is no longer listening.

## Supervisor review round 2

1. **CSV / formula injection — fixed.** `csvEscape` now checks the raw first character of every string cell in all three CSV generators and prefixes `'` for `=`, `+`, `-`, `@`, tab (0x09) and CR (0x0D), then applies the existing RFC 4180 quoting. Numeric cells are unaffected. Unit tests cover every trigger in the general IOC CSV, Sentinel watchlist and Splunk lookup (value, tags, context/description), plus numeric and normal-text non-prefixing; the browser-captured CSV showed `"'=HYPERLINK(""http://x.example-bad.com"",""click"") ..."`.
2. **Ambiguous file-extension domains — fixed.** New persisted setting `includeAmbiguousDomains`, default `false`. `isAmbiguousDomainRow` recognises the `Ambiguous (file-extension TLD)` and `Possible file name` tags; `filterMachineExportRows` removes them from KQL, SPL, Sentinel watchlist, Splunk lookup and STIX only. The table and plain list/CSV/JSON keep them. The export panel shows “N ambiguous domains excluded from hunting and blocking exports (setting)”. Tests cover both states for every machine format, human formats, storage default/persistence and the UI notice.

## How to run

```bash
npm install
npm run dev        # development
npm run build && npm run preview   # production build
npm test
npm run coverage
```
