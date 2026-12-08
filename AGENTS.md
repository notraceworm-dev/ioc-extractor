# SOC Toolkit: Engineering Standards (applies to every app)

You are building one app of the **SOC Toolkit**, a set of small browser-based tools for SOC analysts. Every app is its own repo, but all apps must look and behave like one family. A supervisor (Claude) reviews every app against this file and the app's `BRIEF.md`. An app is accepted only when **every** requirement passes. Do not cut corners, do not leave placeholders, and do not claim something works without running it.

## 1. Stack (fixed)

- Vite + React 18+ + TypeScript with `"strict": true`. No `any`, no `@ts-ignore`.
- Tailwind CSS v4 via `@tailwindcss/vite`.
- Validation: `zod` wherever user input or files are parsed.
- Tests: Vitest + @testing-library/react + jsdom. Coverage via `@vitest/coverage-v8`.
- Icons: `lucide-react` only. No other UI libraries unless the BRIEF allows them.
- Package scripts that **must** exist and pass: `dev`, `build`, `preview`, `lint` (ESLint flat config, typescript-eslint, react-hooks), `typecheck` (`tsc -b --noEmit` or equivalent), `test` (`vitest run`), `coverage`.
- `vite.config.ts` sets `base: "./"` so the built `dist/` works from any sub-path (GitHub Pages).

## 2. Shared look (mandatory)

- Copy `../_shared/soc-theme.css` into `src/styles/soc-theme.css` and import it from `src/index.css` right after `@import "tailwindcss";`. Do not change the tokens; add app-specific styles in other files.
- Use the theme's colour tokens (`bg-surface`, `text-muted`, `border-line`, `text-accent`, `bg-sev-critical` and so on) and its component classes (`.card`, `.btn`, `.btn-primary`, `.btn-ghost`, `.input`, `.badge`, `.kbd`, `.table`). Never hard-code hex colours in components.
- Layout: a top bar with the app icon, the app name, the subtitle "SOC Toolkit", and on the right a "Privacy: runs locally" badge and a GitHub link placeholder (`#`, labelled "Source"). The content area has a max width of 1400 px with `px-6`. The footer reads "Part of the SOC Toolkit · All processing happens in your browser".
- Dark theme only. Body font: the system UI stack; monospace for IOCs, queries, hashes and log lines.
- Severity and status are always shown as **text plus colour**, never colour alone.

## 3. Privacy and security (non-negotiable)

- **No network requests at runtime.** No analytics, no CDN fonts or scripts, no external APIs, no `fetch` to anything outside the app's own bundle. External services (VirusTotal and so on) may only appear as plain links the user clicks, opened with `target="_blank" rel="noopener noreferrer"`, and only when the BRIEF asks for them.
- Never render user-supplied content as HTML (`dangerouslySetInnerHTML` is forbidden). Treat every pasted input as hostile: emails, logs and URLs may contain script tags, very long lines or malformed data.
- Show URLs and domains from user input **defanged** (`hxxp://`, `example[.]com`) unless the user explicitly refangs them. Never make them clickable links to the malicious target.
- Persist data only in `localStorage` (or IndexedDB if the BRIEF says so), under a key prefixed with the app slug, with a `schemaVersion`. Provide a "Clear all data" action wherever data is stored.
- Sample data uses fictional organisations (Contoso, Northwind, Fabrikam, Tailspin, Litware, Woodgrove, Adatum), `example.com`/`example.net`/`example.org` domains, documentation IPs (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`) or private ranges, and `+1-555-01xx` phone numbers. **Never use real people, real companies' data or real secrets.** Hashes in samples are random hex, not real malware hashes, unless the BRIEF says otherwise.

## 4. Robustness

- Handle empty input, huge input (at least 5 MB of pasted text without freezing for more than about 1 s; move heavy work into a Web Worker if needed), Unicode, Windows (`\r\n`) line endings and malformed data, without crashing. Show a friendly inline message instead.
- Wrap the app in an error boundary that shows a recoverable error panel.
- Every button does something real. No "TODO", "coming soon", lorem ipsum or dead links (except the "Source" placeholder).
- Copy buttons use the Clipboard API with a visible "Copied" confirmation. Downloads use Blob URLs with sensible file names (`<app-slug>-YYYY-MM-DD.<ext>`).

## 5. Accessibility

- Every input has a visible label or `aria-label`. Usable by keyboard alone, with visible focus rings (the theme provides them). Logical heading order. WCAG AA contrast (the theme meets it if you use the tokens).

## 6. Code structure

```
src/
  lib/          pure logic (parsers, analyzers, converters): no React, fully unit-tested
  components/   reusable UI
  pages/ or features/  screens
  data/         sample data, schemas, storage
  styles/       soc-theme.css (copied), app styles
  test/         test setup and fixtures
```

- Keep files under about 300 lines. Name things clearly. Comment only where the logic is not obvious (for example RFC details).

## 7. Testing (you must run these yourself)

- Unit tests for **every** exported function in `src/lib/`, including edge cases and hostile input. Coverage of `src/lib/` must be at least **90 %** lines and branches.
- At least one component test per main screen that exercises the main user flow (paste or enter input, see the result, use a key action).
- Realistic fixtures in `src/test/fixtures/` that mirror what a SOC analyst really pastes. The BRIEF lists the minimum.

## 8. Repository deliverables

- `README.md`: a one-paragraph description, a features list, a screenshot placeholder section (`docs/screenshot.png`; take a real screenshot if you can, otherwise leave the heading with a note), quick start (`npm install`, `npm run dev`), scripts, a privacy statement, a project structure overview and the licence (MIT).
- `LICENSE` (MIT, copyright "SOC Toolkit contributors").
- `.gitignore` for node, dist and coverage.
- Initialise git in the app folder and make clean commits with meaningful messages. **Do not push anywhere and do not add remotes.**

## 9. Definition of done (run all of these before you report)

1. `npm install` works from clean.
2. `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` all pass with **zero errors**. Paste the summary lines in your report.
3. `npm run coverage` shows at least 90 % for `src/lib/`.
4. You have started `npm run preview` or `npm run dev` and checked that the page loads without console errors (or explain why you could not check).
5. Every item in the BRIEF's acceptance checklist is met.
6. **Stop every server or background process you started** (vite dev/preview, watchers) before you finish. Leftover processes lock `node_modules` on Windows and break the supervisor's clean install. Other apps are built in parallel, so never use a fixed port: pass `--port 0`, or check that the port is free first.

## 10. Final report

When you finish, write `REPORT.md` in the app folder with:

```
# <App name> build report
## What was built
## Acceptance checklist   (copy every item from BRIEF.md and mark [x] done or [ ] not done, with a note)
## Commands and results   (lint / typecheck / test / coverage / build summary lines)
## Known gaps or deviations   ("none" only if there truly are none)
## How to run
```

Be honest. A reported gap gets fixed; a hidden gap found in review sends the whole app back.
