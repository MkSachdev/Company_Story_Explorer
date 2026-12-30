import { useEffect, useMemo, useState } from 'react'
import sample from './data/filings.json'
import { analyzeData } from './lib/audit'
import { canonicalize } from './lib/canonical'
import { formatInr, formatMargin } from './lib/format'
import { ingestDataset } from './lib/ingest'
import { buildNarrative, displayValues } from './lib/narrative'
import type { DisplayMode } from './lib/narrative'
import type { ValidatedDocument } from './types'
import { DataQuality } from './components/DataQuality'
import { FinancialChart } from './components/FinancialChart'
import type { ChartUnit } from './components/FinancialChart'
import { FilingLedger } from './components/FilingLedger'
import { InputPanel } from './components/InputPanel'
import { StoryTimeline } from './components/StoryTimeline'

const bundledResult = ingestDataset(sample)
if (!bundledResult.ok) throw new Error(`Bundled sample is invalid: ${bundledResult.errors.join(' ')}`)
const bundledDocument = bundledResult.document

export default function App() {
  const [dataset, setDataset] = useState<ValidatedDocument>(bundledDocument)
  const [sourceLabel, setSourceLabel] = useState('bundled sample')
  const [mode, setMode] = useState<DisplayMode>('estimate')
  const [unit, setUnit] = useState<ChartUnit>('auto')

  const canonical = useMemo(() => canonicalize(dataset), [dataset])
  const issues = useMemo(() => analyzeData(canonical), [canonical])
  const narrative = useMemo(() => buildNarrative(canonical, issues), [canonical, issues])

  useEffect(() => {
    globalThis.document.title = `${narrative.company} | FileSure company story`
  }, [narrative.company])

  const firstYear = narrative.years[0] ?? null
  const latestYear = narrative.years.at(-1) ?? null
  const firstValues = firstYear ? displayValues(firstYear, mode) : null
  const latestValues = latestYear ? displayValues(latestYear, mode) : null
  const revenueMultiple = firstValues && latestValues && firstValues.revenueInr > 0 && firstYear !== latestYear ? latestValues.revenueInr / firstValues.revenueInr : null
  const isSample = sourceLabel === 'bundled sample'

  const fyText = (list: typeof narrative.years) => list.map((year) => `FY ${year.fy}`).join(', ')
  const losses = narrative.years.filter((year) => (displayValues(year, mode)?.profitInr ?? 0) < 0)
  const gaps = narrative.years.filter((year) => year.missing)
  const changes = canonical.events.filter((event) => event.form === 'Director joined' || event.form === 'Director left')
  const points: string[] = []
  if (firstValues && latestValues && firstYear !== latestYear) points.push(`Revenue ${latestValues.revenueInr >= firstValues.revenueInr ? 'grew' : 'fell'} from ${formatInr(firstValues.revenueInr)} to ${formatInr(latestValues.revenueInr)}.`)
  if (latestValues) points.push(losses.length === 0 ? 'No loss years in the accounts supplied.' : losses.length <= 4 ? `Made a loss in ${fyText(losses)}.` : `Made a loss in ${losses.length} years.`)
  if (changes.length > 0) points.push(changes.length <= 3 ? `${changes.map((event) => `${String(event.raw.name ?? 'A director')} ${event.form === 'Director left' ? 'left' : 'joined'}`).join(', ')} (board changes).` : `${changes.length} director changes are on record.`)
  if (gaps.length > 0) points.push(gaps.length <= 4 ? `No accounts supplied for ${fyText(gaps)}.` : `Accounts are missing for ${gaps.length} years.`)

  function loadDocument(nextDocument: ValidatedDocument) {
    setDataset(nextDocument)
    setSourceLabel('uploaded JSON')
    setMode('estimate')
  }

  function restoreSample() {
    setDataset(bundledDocument)
    setSourceLabel('bundled sample')
    setMode('estimate')
  }

  return (
    <div className="app" id="top">
      <header className="site-header section-shell">
        <a className="brand" href="#top" aria-label="FileSure company story home"><span className="brand-mark">fs</span><span>FileSure <small>company story</small></span></a>
        <nav className="site-nav" aria-label="Page sections"><a href="#financials">Financials</a><a href="#story">Story</a><a href="#data-quality">Data checks</a><a href="#input">Inspect JSON</a></nav>
      </header>

      <main>
        <section className="hero section-shell" aria-labelledby="company-title">
          <div className="hero-copy">
            <div className="sample-badge"><span aria-hidden="true" />{isSample ? 'Illustrative sample data' : 'Uploaded dataset · processed locally'}</div>
            <p className="eyebrow">A company’s story / {firstYear && latestYear ? `FY ${firstYear.fy}—FY ${latestYear.fy}` : 'filing record'}</p>
            <h1 id="company-title">{narrative.company}</h1>
            <p className="hero-summary">
              {firstValues && latestValues && firstYear && latestYear
                ? `From ${formatInr(firstValues.revenueInr)} in FY ${firstYear.fy} to ${formatInr(latestValues.revenueInr)} in FY ${latestYear.fy} — ${issues.length} data issues checked, with every handling decision shown.`
                : `A source-checked view of ${canonical.document.filings.length} filings. Add Accounts rows to build a revenue and profit story.`}
            </p>
            <div className="hero-actions"><a className="button primary" href="#story">Read the story <span aria-hidden="true">↓</span></a><a className="button secondary" href="#data-quality">See the data checks</a></div>
          </div>
          <aside className="hero-note">
            <p className="note-label">One-minute read</p>
            {points.length > 0 ? <ul>{points.map((point) => <li key={point}>{point}</li>)}</ul> : <p>No accounts to summarise yet.</p>}
          </aside>
        </section>

        <section className="kpi-grid section-shell" aria-label="Company highlights">
          <article className="kpi-card"><p>Latest revenue</p><strong>{latestValues ? formatInr(latestValues.revenueInr) : '—'}</strong><span>{latestYear ? `FY ${latestYear.fy} · ${latestValues?.source === 'estimate' ? 'best estimate' : 'as reported'}` : 'No Accounts rows'}</span></article>
          <article className="kpi-card"><p>Latest profit</p><strong className={latestValues && latestValues.profitInr < 0 ? 'negative-text' : ''}>{latestValues ? formatInr(latestValues.profitInr) : '—'}</strong><span>{latestValues ? `${formatInr(latestValues.profitInr, 'lakh')} · ${formatMargin(latestValues.profitInr, latestValues.revenueInr)} margin` : 'No profit figure'}</span></article>
          <article className="kpi-card"><p>Revenue growth</p><strong>{revenueMultiple !== null ? `${revenueMultiple.toFixed(1)}×` : '—'}</strong><span>{firstYear && latestYear ? `since FY ${firstYear.fy}` : 'Not enough years'}</span></article>
          <article className="kpi-card"><p>Data checks</p><strong>{issues.length}</strong><span>{canonical.authoritativeAccounts.length} years of accounts · {canonical.document.filings.length} filing rows</span></article>
        </section>
        <p className="source-note section-shell">Revised filings take precedence · exact duplicates are excluded from calculations · original rows remain in the ledger</p>

        <div id="financials"><FinancialChart years={narrative.years} mode={mode} unit={unit} onModeChange={setMode} onUnitChange={setUnit} /></div>
        <div id="story"><StoryTimeline years={narrative.years} mode={mode} /></div>
        <div id="data-quality"><DataQuality issues={issues} auditTrail={canonical.auditTrail} mode={mode} onModeChange={setMode} /></div>
        <div id="ledger"><FilingLedger canonical={canonical} issues={issues} /></div>
        <InputPanel onLoad={loadDocument} onReset={restoreSample} sourceLabel={sourceLabel} />
      </main>

      <footer className="site-footer section-shell"><p>Independent take-home project · {isSample ? 'illustrative sample data only' : 'uploaded data processed locally'} · not affiliated with FileSure or MCA.</p><a href="#top">Back to top ↑</a></footer>
    </div>
  )
}
