# BRIEF: IOC Extractor & Converter (SOC Toolkit app 02)

**Slug:** `ioc-extractor` · **Icon:** lucide `ScanSearch`

## Purpose
An analyst pastes messy text (a threat-intel report, a Proofpoint/Defender alert, an email, firewall logs, a CSV) and in seconds gets a clean, deduplicated, correctly classified list of indicators of compromise, ready to block, hunt or share. It must be **more accurate than a naive regex**: real reports are full of defanged indicators, version numbers, file names and benign domains that trip up simple tools.

## 1. Input
- A large monospace textarea ("Paste text, logs or a report").
- "Open files" button plus drag-and-drop onto the textarea: `.txt .log .csv .tsv .json .eml .md .html .xml`, several at once, 20 MB total. Files are read locally (FileReader). For `.html` and `.xml`, strip tags before extraction. Show each loaded file as a chip with its size and an × to remove it.
- "Load sample" loads a realistic fictional threat report (see section 7).
- "Clear" empties everything.
- Extraction runs automatically 300 ms after typing stops. For input over 200 KB it runs in a Web Worker with a progress indicator; the UI must never freeze.

## 2. Indicator types and rules (implement each as a tested function in `src/lib/`)

All extraction first **refangs** a working copy, while keeping each indicator's original text for context. Refang patterns: `hxxp`, `hxxps`, `hXXp`, `fxp`, `[.]`, `(.)`, `{.}`, `[dot]`, `(dot)`, ` . ` around dots inside hostnames, `[:]`, `[://]`, `[@]`, `[at]`, `(at)`, and `\.` escaped dots.

| Type | Rules |
|---|---|
| **IPv4** | Four octets 0–255, no leading zeros beyond a single `0`. Must not be part of a longer dotted number (for example `10.0.19045.1234` and `1.2.3.4.5` are **not** IPs). Tag private (RFC 1918), loopback, link-local, CGNAT 100.64/10, documentation (192.0.2/24, 198.51.100/24, 203.0.113/24), multicast, broadcast and 0.0.0.0/8 as **Private/Reserved** with the specific reason. Accept an optional `:port` and record the port separately. |
| **IPv6** | Full and compressed forms, validated (only one `::`, at most 8 groups, hex groups of 1–4). Must not match MAC addresses or timestamps such as `12:30:45`. Tag `::1`, `fe80::/10`, `fc00::/7` and `2001:db8::/32` as Private/Reserved. |
| **Domain** | Labels of 1–63 characters (letters, digits, hyphen, no leading or trailing hyphen) and a TLD that is in a **bundled IANA TLD list** (ship the list as a static file in `src/data/tlds.ts` with a comment giving the source and date; no runtime download). Lower-case the result. Domains whose TLD is also a common file extension (`zip mov py sh rs pl md ps cs app pub doc` ... whichever TLD collides with the extension list in section 2.1) are tagged **"possible file name"** when the token looks like a file (no subdomain and appears after words like "file", "attachment", "named", "dropped", or before "was executed/opened/downloaded"), otherwise tagged as ambiguous. |
| **URL** | `http(s)`, `ftp` and `hxxp(s)` schemes; keep the path, query and fragment; stop at whitespace, quotes, `<>`, or a trailing `)` `]` `,` `.` `;` that is clearly punctuation. Also extracts the URL's host as a domain or IP (toggle, on by default). |
| **Email** | Standard local@domain with a valid TLD (refanged forms included). Also extracts the domain (same toggle). |
| **MD5 / SHA-1 / SHA-256 / SHA-512** | Exactly 32 / 40 / 64 / 128 hex characters with non-hex boundaries on both sides. Must **not** match: GUIDs/UUIDs (with or without dashes when the dashed form appears), hex inside a longer hex run, or strings that are all one character (`0000...`). Lower-case. |
| **CVE** | `CVE-YYYY-NNNN+`, upper-case, year 1999 to the current year + 1. |
| **MITRE ATT&CK** | `T1234` or `T1234.001`, with a word boundary (not inside other IDs). |
| **File name** | Tokens ending in a risky extension: `exe dll scr bat cmd ps1 psm1 vbs vbe js jse wsf hta lnk iso img vhd msi msix jar docm xlsm pptm one zip rar 7z` (this list = section 2.1). |
| **Registry key** | Starts with `HKLM\`, `HKCU\`, `HKEY_LOCAL_MACHINE\`, `HKEY_CURRENT_USER\`, `HKCR\`, `HKU\`. |
| **Bitcoin address** | Legacy (1/3 + Base58, 26–35 characters) and bech32 (`bc1` + 39–59 characters), validated for allowed characters. |

### 2.2 Classification and noise control
- **Built-in benign list** (editable, saved to localStorage): microsoft.com, office.com, windows.net, google.com, gstatic.com, apple.com, amazon.com, amazonaws.com (parent only), cloudflare.com, github.com, mozilla.org, w3.org, schema.org, example.com/.net/.org, plus your own sensible additions (around 40). A toggle "Hide known-benign" (on by default) hides them and shows "N hidden" with a click to reveal. A subdomain of a benign parent counts as benign **only** when the setting "Treat subdomains of benign domains as benign" is on (off by default, because `evil.blob.core.windows.net` and `attacker.github.io` are real attacker infrastructure). Add a visible tooltip explaining this.
- **Hide private/reserved IPs** toggle (on by default).
- Deduplicate after normalisation. Record for each indicator: type, normalised value, original text as it appeared, occurrence count, the first line number, a 120-character context snippet around the first occurrence, and its tags.

## 3. Results UI
- A summary row of counters per type ("IPv4 12 · Domains 30 · SHA256 4 ..."). Clicking a counter filters the table to that type.
- A results table: checkbox, type badge, value (monospace, **defanged by default**), tags (Private/Reserved, Benign, Possible file name, port), count, line, context (with the match highlighted, rendered as text, never HTML), and actions:
  - Copy.
  - Lookup menu (opens new tabs; refanged value in the URL, encoded): VirusTotal (IP, domain, URL, hash), AbuseIPDB (IP), Shodan (IP), URLscan.io search (domain, URL), MalwareBazaar (hash), NVD (CVE), MITRE ATT&CK page (technique).
- A search box that filters the table, sorting by any column, and select all / none / invert.
- A global **Defang / Refang** switch that changes the display and every export.
- An empty state with guidance; an error banner for unreadable files.

## 4. Exports (selected rows, or all visible rows when nothing is selected)
1. **Plain list**: one per line, optionally grouped by type with `# IPv4` headers.
2. **CSV**: `type,value,count,first_line,tags,context` (correct CSV escaping, UTF-8 with BOM for Excel).
3. **JSON**: an array of objects with the same fields.
4. **Microsoft Sentinel watchlist CSV**: columns `IndicatorType,Indicator,Description,FirstSeen` with `Indicator` as the search key; download plus a note on how to upload it.
5. **Splunk lookup CSV**: columns `indicator,type,description`.
6. **KQL hunting query** (copy): one ready-to-run query per present type, using `let` arrays:
   - IPs: `DeviceNetworkEvents | where RemoteIP in (iocs)` and `union isfuzzy=true CommonSecurityLog | where SourceIP in (iocs) or DestinationIP in (iocs)`
   - Domains/URLs: `DeviceNetworkEvents | where RemoteUrl has_any (iocs)` and `EmailUrlInfo | where UrlDomain in (iocs)`
   - Hashes: `DeviceFileEvents | where SHA256 in (iocs) or SHA1 in (iocs) or MD5 in (iocs)` (use the right column per hash type)
   - Emails: `EmailEvents | where SenderFromAddress in (iocs) or SenderMailFromAddress in (iocs)`
   Every query has a `Timestamp > ago(30d)` filter with the lookback selectable (1, 7, 30, 90 days).
7. **SPL hunting query** (copy): `index=* (src_ip IN (...) OR dest_ip IN (...))`-style searches per type, with `earliest=-30d` using the same lookback selector, and a `| stats count by ...` tail.
8. **STIX 2.1 bundle** (JSON download): one `indicator` object per IOC with a correct `pattern` (for example `[ipv4-addr:value = '203.0.113.5']`, `[file:hashes.'SHA-256' = '...']`, `[domain-name:value = '...']`, `[url:value = '...']`, `[email-addr:value = '...']`), `pattern_type: "stix"`, `valid_from`, deterministic UUIDv5 ids, and a bundle id. Must validate against the STIX 2.1 spec structure (write tests for the patterns, including escaping `'` and `\`).

The query and export generators live in `src/lib/` and are fully unit tested, including escaping of quotes in values.

## 5. Settings (persisted)
Benign list, the toggles, default defang state, KQL/SPL lookback. A "Reset settings" button.

## 6. Must never happen
- A version number, timestamp, MAC address, GUID or file name such as `invoice.pdf` reported as an IP, hash or domain.
- A malicious URL rendered as a clickable link to itself.
- Pasted `<script>` or HTML being executed or rendered.
- The tab freezing on a 5 MB paste.

## 7. Fixtures and tests (minimum)
Create in `src/test/fixtures/`:
1. `threat-report.txt`: a realistic fictional report (around 80 lines) about a phishing-to-ransomware intrusion, with defanged URLs (`hxxps://login-microsoftonline[.]example-secure[.]net/...`), IPs in `[.]` form, SHA-256 and MD5 hashes, a CVE, ATT&CK IDs, file names (`Invoice_2026.iso`, `update.ps1`), a registry Run key, a Bitcoin ransom address, plus noise: version strings, timestamps, `README.md`, benign `microsoft.com` links and private IPs.
2. `proofpoint-alert.txt`: a TAP-style alert text with sender, recipient, a threat URL and an attachment hash.
3. `firewall.log`: 200 lines of Palo Alto-style CSV traffic logs mixing private and public IPs, with ports.
4. `noise.txt`: only false-positive traps (versions, GUIDs, MACs, timestamps, file names, `1.2.3.4.5`, a 31-character hex string, a 65-character hex string) that **must produce zero indicators** apart from any explicitly listed in the test.

Each fixture test asserts the **exact** expected set of indicators by type.

## 8. Acceptance checklist
- [ ] All indicator types in section 2, with the stated rules, each tested.
- [ ] Refanging handles every pattern listed.
- [ ] The `noise.txt` fixture yields no false positives.
- [ ] Benign and private filters work with "N hidden" reveal; the subdomain setting behaves as described.
- [ ] Results table: filter, search, sort, select, copy, lookup links (correct URLs, new tab, noopener).
- [ ] Defang/refang switch affects the display and every export.
- [ ] All 8 exports work, with tests for CSV escaping, KQL/SPL output and STIX patterns.
- [ ] Files: open and drag-drop of several files, HTML stripping, a 20 MB limit with a message.
- [ ] A 5 MB paste completes in a worker without freezing; a progress indicator is shown.
- [ ] Settings persist across reload; reset works.
- [ ] STANDARDS.md fully met (theme, privacy, accessibility, tests ≥90 %, README, git, REPORT.md).
