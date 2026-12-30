# FileSure take-home — Architecture & Design Proposal (pre-coding)

Source: `Filesure_Project.md` + `https://careers.filesure.in/public/data/filings.json`
Sample company: **Tarangini Packaging Private Limited** — 19 filings, FY 2016-17 → 2024-25.
Deadline: Thu 31 Dec 2026, 23:59 IST.

---

## Stack validation — 30 Dec 2026

**Decision: keep the recommended stack, with Node 22 pinned.** A temporary scaffold using the current `create-vite` React + TypeScript template built successfully with Vite 8.4.6 and React 19.3.1; Vitest 5.1.2 then ran a real smoke test successfully under Node 22.24.0. The sandbox's default Node 20.20.2 is not sufficient for current Vitest, so the repository must declare Node `>=22.12` (recommended `.nvmrc: 22.24.0`) and CI must use Node 22.

Verified against current sources:
- [Vite guide](https://vite.dev/guide/): current React + TypeScript template, optimized static production output, Node 20.19+/22.12+ for Vite.
- [Vitest guide](https://vitest.dev/guide/): Vitest 5 requires Vite >=6.4 and Node >=22.12; it reuses the Vite config. npm registry currently reports Vitest 5.1.2 and Vite 8.4.6.
- [GitHub Pages docs](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site): a custom GitHub Actions workflow is the recommended route for a build process other than branch publishing/Jekyll. A static Vite `dist` deploy fits exactly.
- [FileSure company page](https://www.filesure.in/company/reliance-industries-limited/L17110MH1973PLC019786): the real product uses FY labels, Indian currency grouping, source-linked values, "Direction, not one number", "Why it matters?", and current/past records kept separate. The page design should borrow these conventions, not invent a different financial vocabulary.

### Stack decision after validation

| Concern | Decision | Why |
|---|---|---|
| Build/UI | Vite 8 + React 19 + TypeScript + `@vitejs/plugin-react` | Current template and static build verified; component boundaries keep the UI maintainable. |
| Styling/chart | Plain CSS tokens + semantic HTML + custom SVG | No runtime CDN/font dependency, precise gap/estimate/negative-value rendering, accessible DOM text and data table; no canvas-only chart. |
| Tests | Vitest 5 + React Testing Library/jsdom for input-state UI tests | Same toolchain as Vite; pure data tests plus UI edge-case tests. |
| Runtime | No backend, API key, database, or runtime AI | Appropriate for one bundled sample and local-only uploads; deterministic and cheap to host. |
| Hosting | GitHub Pages + GitHub Actions, `dist` artifact, relative Vite `base` | Public repo is already required; supports project-page URLs without a router or server. |
| Rejected for this task | Next.js/Vercel, Recharts/D3, Tailwind, backend/AI runtime | More moving parts or heavier dependencies than a nine-year static story needs. |

**Non-technical validation:** retain the editorial dossier layout, but use FileSure-like plain-English labels, `en-IN` numbering, explicit FY labels, source IDs, "why this matters" explanations, and current-versus-past records. Do not copy FileSure branding or imply affiliation. The source data remains illustrative.


---

## 1. What is actually in the data (ground truth)

Canonical Accounts figures after unit conversion (₹ lakh):

| FY | ID | Filed | Unit as filed | Revenue | Profit | Margin |
|---|---|---|---|---:|---:|---:|
| 2016-17 | S1014 | 2017-10-28 | rupees | 18.40 | -3.10 | -16.8% |
| 2017-18 | S1042 | 2018-10-30 | lakhs | 96.40 | 4.10 | 4.3% |
| 2018-19 | S1081 | 29/10/2019 & 2019-10-29 | lakhs | 214.70 | 18.20 | 8.5% |
| 2019-20 | S1129 | 2021-01-12 | lakhs | 198.30 | -22.60 | -11.4% |
| 2020-21 | — | — | — | **missing** | — | — |
| 2021-22 | S1166 → S1171 (Revised) | 2022-10-27 / 2022-12-15 | lakhs | 402.90 → **412.90** | 31.50 → **29.80** | 7.2% |
| 2022-23 | S1204 | 2023-10-29 | crores | 638.00 | 54.00 | 8.5% |
| 2023-24 | S1239 | 2024-10-30 | lakhs (?) | **8.91** (≈891 if crores) | 0.77 (≈77) | 8.6% |
| 2024-25 | S1266 | 2025-10-30 | lakhs | 1124.60 | 102.30 | 9.1% |

Non-accounts events:
- 2016-07-11 Incorporation: ₹1,00,000 capital; directors Meera Joshi, Arvind Rao.
- 2017-11-26 & 2018-11-29 Annual returns: 2 shareholders.
- 2019-02-15 Share allotment: 15,000 shares, ₹45,00,000 raised (₹300/share).
- 2020-01-20 Loan registered: Sample Bank, ₹1,20,00,000.
- 2020-12-02 Arvind Rao left; Farah Khan joined (same day).
- 2019-06-30 Loan repaid: Sample Bank, ₹1,20,00,000 (**before** the loan was registered).
- 2023-11-28 Annual return: 5 shareholders.

### Planted problems (with confidence)

| # | Issue | Evidence | Handling |
|---|---|---|---|
| A | Mixed units | `rupees`, `lakhs`, `crores` across Accounts | Convert all to canonical integer INR at ingest; display in ₹ lakh / ₹ crore |
| B | Duplicate ID + mixed date format | S1081 twice, `29/10/2019` and `2019-10-29`, identical values | Parse strict ISO + unambiguous DD/MM/YYYY; collapse only exact normalized duplicates, exclude conflicting rows, and log every source row |
| C | Revised filing | S1171 (note "Revised", 2022-12-15) supersedes S1166 | Use revised as authoritative; show original + delta in audit trail |
| D | Non-chronological array | S1190 (2019-06-30) sits between 2022 and 2023 rows; IDs are not time-ordered | Sort by parsed `filed` date, never by array position or ID |
| E | Apparent loan chronology conflict | Repayment filing date 2019-06-30 precedes registration filing date 2020-01-20, same lender & amount | `filed` is not necessarily the event date, so do not call this impossible; flag as unverified and keep both events visible with the caveat |
| F | Missing year | No FY 2020-21 Accounts; only 3 of 9 Annual returns | Gap marker in chart/timeline, no interpolation, no "zero" rendering |
| G | Suspected unit-label typo | FY 2023-24 `lakhs` 8.91 / 0.77 between 638 and 1124.6 (-98.6%, then +12,526%); 8.6% margin matches neighbours if `crores` | **Flag as suspected, never silently overwrite.** Show "as reported" (₹8.91 lakh) and "best estimate" (₹891 lakh ≈ ₹8.91 cr) with explicit caveat and toggle |
| H | Unusually late filing | FY 2019-20 Accounts filed 2021-01-12 (~9.4 months after FY end), all others Oct/Nov | Flag relative to peer years; avoid asserting a specific statutory due date |
| I | Ownership trail gap | Shareholders 2 → 5 between FY17-18 and FY22-23 with no transfer filings | Soft observation (incomplete record, not an error) |

Story in one line: ₹18.4 lakh revenue at incorporation-year accounts → ₹11.25 crore in FY24-25 (~61×), one loss year (FY19-20) after turning profitable, a clean board handover in Dec 2020, and 9 data issues surfaced with evidence.

---

## 2. Recommended architecture

**Stack:** Vite + React + TypeScript, plain CSS with design tokens, custom SVG chart, Vitest for unit tests, static deploy to GitHub Pages via GitHub Actions. No backend, no runtime AI, no API keys, no external fonts/CDN at runtime.

Why:
- Assignment allows any free static host; GitHub Pages ties the live link and public repo together.
- 9 financial years does not need Recharts/D3 — a hand-built SVG gives exact control over missing-year gaps, negative bars, hatched "estimate" bars, responsive labels, and zero library weight.
- Plain CSS tokens avoid utility-class churn and work cleanly in the sandboxed preview.
- AI is used in development (as the assignment expects), not at runtime: deterministic, auditable, no hallucinated numbers, works offline.

### Layered, pure core

```
bundled filings.json (immutable exact copy of source)
   │
   ▼  src/lib/ingest.ts      schema validation, date parsing (ISO / unambiguous DD-MM-YYYY),
   │                        file-size & row-count guards, input-state classification
   ▼  src/lib/canonical.ts   unit → integer INR, dedupe by ID, revision resolution,
   │                        chronological sort, FY grouping  → emits AuditEvent[]
   ▼  src/lib/audit.ts       deterministic rule engine (A–I) → Issue[] with
   │                        {severity, confidence, evidence, handling, filingIds}
   ▼  src/lib/narrative.ts   authoritative series + as-reported series, gap markers,
   │                        milestones, year-by-year plain-English beats → ViewModel
   ▼  src/components/*       Summary · StoryTimeline · FinancialChart ·
                            DataQuality · FilingLedger · InputPanel
```

Design principles:
1. **Pure, deterministic core with zero DOM dependencies** — every data transformation is unit-tested against fixtures for each planted anomaly plus empty / malformed / oversized input. This makes the live round-2 edits safe.
2. **Never silently repair** — every transformation emits an audit record; suspected issues carry confidence + evidence + the exact handling decision.
3. **One canonical unit internally** (integer rupees, formatted at the edge) avoids float drift.
4. **Content visible without interaction** — key numbers and the full "What we found / How we handled it" table rendered in semantic HTML (not only inside SVG or hidden tabs), with an accessible data table alternative to the chart. Automated graders and CAs both benefit.
5. **Local-only upload/paste** — the "Inspect your own filings JSON" panel parses in-browser, never sends data anywhere; degrades gracefully on empty, wrong, or very long input.

### Page structure & visual direction ("editorial company dossier")
- Warm paper background, deep ink text, restrained teal accent, amber for warnings, muted red for losses; serif display headline + system sans body + tabular numerals.
- **Above the fold:** company name, "Illustrative sample data" badge, one-line verdict ("From ₹18.4 lakh to ₹11.25 crore in nine years — 9 data issues checked"), 4 KPI tiles, year jump rail.
- **The story:** year-by-year chapters (Financial Year header + events + plain-English beat + revenue/profit line + inline flags for revised/estimated/missing years).
- **Financials:** responsive SVG revenue bars + profit line/margin in ₹ lakh or ₹ crore (toggle), losses below zero, dashed hatched bar for the estimated FY23-24, explicit empty slot for FY20-21, hover/tap tooltip + accessible table.
- **Data quality:** severity-grouped "What we found & how we handled it" issue cards (Evidence · Handling · Confidence), with the "As reported / Best estimate" toggle for FY23-24 and the unverified loan pair clearly separated.
- **Filing ledger:** complete chronological list with original `filed` strings, source IDs, and badges for duplicate/revised/flagged rows; expandable detail.
- **Input panel:** file chooser / paste JSON with explicit empty, invalid-schema, and too-large states; bundled sample always one click away.

---

## 3. End-to-end workflow

1. **Finalise decisions** (stack, input scope, ambiguity policy, visual direction) — this step.
2. **Scaffold** Vite/React/TS, copy exact `filings.json`, create `ai-chats/` in repo from day one.
3. **Engine first, test-driven**: write failing tests for anomalies A–I + input edge cases, then implement `ingest → canonical → audit → narrative` until green. (Produces genuine AI-steering history to export.)
4. **UI**: build the 5 sections, mobile-first at 375px and desktop at 1280px, verify empty/wrong/very-long states.
5. **Verify**: independently recompute every displayed figure; `npm test && npm run build`; check contrast, keyboard nav, no horizontal scroll.
6. **Deploy & document**: GitHub Pages via Actions; public README with architecture, decisions and rejected alternatives; commit real unedited `ai-chats/*.md` exports.
7. **Video**: ~5 min, camera + screen, unscripted — live page walkthrough, trace one filing (S1239) from raw JSON to flagged estimate, decisions & trade-offs, one real AI mistake and the fix.
8. **Submit** before 31 Dec 23:59 IST: live link, public repo, full AI chats, video.

Suggested time split (~3 h): 20 min decisions/scaffold · 75 min engine+tests · 50 min UI+responsive · 20 min deploy/docs · 30 min chats/video.

---

## 4. Challenges, weaknesses & mitigations

- **Tiny dataset (19 rows):** statistical anomaly detection (z-score/ML) is unreliable; use explicit deterministic rules with stated confidence instead.
- **FY23-24 ground truth is unknowable:** it could genuinely be a 99% collapse. Dual-view + caveat + reasoning avoids asserting a guess as fact; risk remains that graders expect the other interpretation, so both must be prominent.
- **Regulatory claims:** MCA due dates changed over the years; describe FY19-20 as "later than every other year here" rather than citing a deadline.
- **Date ambiguity in arbitrary uploads:** reject ambiguous `DD/MM/YYYY` (e.g. `03/04/2020`) with a clear error rather than silently guessing; `29/10/2019` in the sample is unambiguous.
- **Automated checks:** may look for specific numbers/strings; put all key figures in DOM text, include both `₹8.91 lakh` (reported) and `₹891 lakh` / `₹8.91 crore` (estimate), and keep the audit section visible by default.
- **No persistence / no multi-company search:** out of scope for a single made-up company; upload is session-only by design (privacy).
- **Process constraints:** unedited AI chat exports (including this conversation) and an unscripted camera-on video are mandatory; allocate time for both, and do not ask AI to write the video script or fabricate chats.
- **Tight deadline:** tomorrow night IST — ship a clean, tested V1 before polishing.

---

## Implementation checkpoint — 30 Dec 2026

- The application is in `filesture-story/`; the supplied JSON is copied exactly into `src/data/filings.json`.
- The validated stack is implemented with Node `22.24.0` pinned in `.nvmrc` and declared in `package.json`.
- **30 tests pass**, the TypeScript/Vite production build passes, and oxlint reports zero warnings/errors.
- Chromium checks passed at 1280px and 390px: estimate/reported toggles, narrative/chart consistency, empty/invalid/wrong-schema/oversized input, sample restore, no mobile page overflow, and no browser runtime errors. Chart, story, and issue cards paginate for long datasets; an 8,999-row stress input rendered one bounded page successfully.
- `README.md` and `.github/workflows/deploy.yml` are included. The actual public GitHub repository, Pages setting, live URL, genuine AI-chat exports, and unscripted video remain user submission steps; they are not claimed as completed here.
