# Tarangini Packaging — FileSure company story

A responsive, source-checked page that turns one made-up company's MCA-style filings into a story a business owner can read in a minute.

**Sample company:** Tarangini Packaging Private Limited  
**Source:** the supplied `filings.json` (19 raw rows, FY 2016-17 to FY 2024-25)  
**Live URL:** add the GitHub Pages URL after the first deployment.

## What the page does

- Shows a one-minute summary, latest revenue/profit, margin and revenue growth.
- Tells a year-by-year story with related incorporation, annual-return, share-allotment, loan and director events.
- Normalizes `rupees`, `lakhs` and `crores` to integer INR, using Indian number formatting.
- Uses the revised FY 2021-22 Accounts row (S1171), collapses the exact S1081 duplicate for calculations, and retains both raw rows.
- Shows FY 2020-21 as a gap, never as zero or an interpolated value.
- Flags mixed units, duplicate/date formats, unsorted input, missing coverage, a suspected FY 2023-24 unit-label mismatch, relative late filing, an apparent loan chronology conflict, and an ownership-record gap.
- Offers **Best estimate** and **As reported** views. The estimate is an inference, never a silent overwrite; the reported values remain available.
- Includes an accessible data table, a complete raw filing ledger, and a local-only JSON upload/paste panel.

## Stack and architecture

- **Vite 8 + React 19 + TypeScript** for the static application.
- **Plain CSS design tokens + semantic HTML + custom SVG**; a separate mobile bar list keeps the chart readable on phones.
- **Vitest 5 + React Testing Library/jsdom** for data-engine and UI tests.
- **No backend, database, API key, runtime AI, external font, or runtime CDN.** Uploaded JSON is parsed locally in the browser and is not persisted or transmitted.
- **GitHub Pages + GitHub Actions** for public static hosting.

The data path is deliberately pure and testable:

```text
src/data/filings.json
  → ingest.ts       validate schema, parse dates, classify input errors
  → canonical.ts    convert units, dedupe, resolve revisions, sort, audit
  → audit.ts        deterministic evidence/confidence/handling rules
  → narrative.ts    year range, gaps, events, reported/estimate view models
  → React components
```

Canonical money is integer INR. Dates are parsed explicitly as ISO or unambiguous `DD/MM/YYYY`; ambiguous dates are rejected rather than guessed. `filed` dates are not treated as proof of event dates or statutory due dates.

## Local development

Use **Node 22.24.0** (`.nvmrc` is included; current Vitest requires Node 22.12+):

```bash
npm ci
npm run dev
```

Useful checks:

```bash
npm test          # unit + component tests
npm run lint
npm run build     # TypeScript check + optimized static dist/
npm run preview
```

The current suite has **32 tests** covering the supplied anomalies, conflicting filings, raw-row fidelity, empty/wrong input, formatting, narrative consistency, pagination, and UI states. The page was also checked in Chromium at 1280px and 390px, including toggles, sample restore, empty/invalid/wrong-schema/oversized input, mobile overflow, and an 8,999-row stress dataset. Long datasets paginate the chart, story and issue cards; the ledger and audit render incrementally.

## Input behavior

The bundled sample loads immediately. The **Inspect your own filings JSON** panel supports:

- empty paste;
- malformed JSON;
- wrong root/schema or malformed Accounts rows;
- files over **2 MB** and datasets over **10,000 rows**;
- valid empty datasets and datasets with no Accounts rows.

The ledger renders incrementally (30 rows at a time) so long valid inputs do not create an unbounded page. Uploads are session-only; **Restore sample** returns to the bundled data.

## Deploy to GitHub Pages

1. Create a **public** GitHub repository and push this folder's contents to `main`.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. Push/trigger `.github/workflows/deploy.yml`. It runs `npm ci`, tests, lint and build with Node from `.nvmrc`, then uploads `dist` and deploys through the `github-pages` environment.
5. Open the Pages URL and verify it without signing in.

The Vite `base` is `./`, so the single-page build works at both a user-site root and a project-site `/repository/` path. There is no client-side router requiring a rewrite rule.

## Submission checklist (important)

The assignment also requires artifacts that code cannot generate honestly for you:

- **Full AI chats:** export the real, unedited conversations as Markdown into `ai-chats/`. Check that each file contains your own messages in full. Do not use a generated summary as a chat transcript.
- **Video:** record an unscripted, camera-on walkthrough of about five minutes. Use a few bullet points, not an AI-written script. Trace one filing (for example S1239) from raw JSON to the flagged estimate, explain decisions/trade-offs, and show a real AI mistake and fix.
- **Submission:** live public link, public repository, genuine `ai-chats/*.md` exports, and the video, before **Thursday 31 December 2026 at 23:59 IST**.

## Known limitations / decisions

- This is intentionally a single-company static story, not a multi-company MCA search product.
- The FY 2023-24 unit correction is a medium-confidence inference. Both views are provided because the source alone cannot prove which interpretation is correct.
- Missing rows describe the supplied dataset, not proof that a company failed to file.
- The late-filing and loan rules avoid legal conclusions without original due dates, extensions, event dates, or documents.
- Next.js/Vercel, Recharts/D3, Tailwind, a backend, and runtime AI were considered and rejected as unnecessary moving parts for this task.
