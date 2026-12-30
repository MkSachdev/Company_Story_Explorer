import { useEffect, useMemo, useState } from 'react'
import type { CanonicalResult } from '../types'
import type { Issue } from '../lib/audit'
import { formatDate } from '../lib/format'

interface FilingLedgerProps {
  canonical: CanonicalResult
  issues: Issue[]
}

type Filter = 'all' | 'accounts' | 'events' | 'flagged'

const PAGE_SIZE = 30

export function FilingLedger({ canonical, issues }: FilingLedgerProps) {
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  useEffect(() => setVisibleCount(PAGE_SIZE), [filter, query])

  const statusBySource = useMemo(() => new Map(canonical.rowStatuses.map((row) => [row.sourceIndex, row])), [canonical.rowStatuses])
  const flaggedIds = useMemo(() => new Set(issues.filter((issue) => ['duplicate-and-date', 'revised-accounts', 'suspected-unit-typo', 'late-accounts', 'loan-chronology', 'ownership-gap'].includes(issue.id)).flatMap((issue) => issue.filingIds)), [issues])
  const filings = useMemo(() => [...canonical.document.filings].sort((a, b) => a.filedIso.localeCompare(b.filedIso) || a.sourceIndex - b.sourceIndex), [canonical.document.filings])
  const filtered = filings.filter((filing) => {
    const status = statusBySource.get(filing.sourceIndex)
    const matchesFilter = filter === 'all' || (filter === 'accounts' && filing.form === 'Accounts') || (filter === 'events' && filing.form !== 'Accounts') || (filter === 'flagged' && (flaggedIds.has(filing.id) || (status?.status ?? 'ok') !== 'ok'))
    const matchesQuery = query.trim() === '' || `${filing.id} ${filing.form} ${filing.filed} ${filing.financial_year ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())
    return matchesFilter && matchesQuery
  })
  const visible = filtered.slice(0, visibleCount)

  return (
    <section className="ledger-section section-shell" aria-labelledby="ledger-title">
      <div className="section-heading">
        <div><p className="eyebrow">Source, row by row</p><h2 id="ledger-title">Complete filing ledger</h2></div>
        <span className="count-badge">{canonical.document.filings.length} raw rows</span>
      </div>
      <p className="section-intro">Chronological by parsed filed date. Duplicates and superseded rows are retained here even when they are excluded from calculations.</p>
      <details>
      <summary>Show every filing row</summary>
      <div className="ledger-controls">
        <div className="filter-buttons" aria-label="Filter filings">
          {([['all', 'All'], ['accounts', 'Accounts'], ['events', 'Other filings'], ['flagged', 'Flagged']] as [Filter, string][]).map(([value, label]) => <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
        </div>
        <label className="search-label">Search filings<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ID, form, date or FY" /></label>
      </div>
      <p className="result-count" aria-live="polite">Showing {visible.length} of {filtered.length} matching rows</p>
      {visible.length === 0 ? (
        <div className="empty-state"><strong>No matching filings</strong><p>Try another filter or clear the search.</p></div>
      ) : (
        <div className="table-scroll ledger-table-wrap">
          <table className="ledger-table">
            <thead><tr><th scope="col">Filed</th><th scope="col">Form / FY</th><th scope="col">Source ID</th><th scope="col">Status and raw row</th></tr></thead>
            <tbody>
              {visible.map((filing) => {
                const status = statusBySource.get(filing.sourceIndex)
                const rowStatus = status?.status ?? 'ok'
                const rawJson = JSON.stringify(filing.rawSource, null, 2)
                return (
                  <tr id={`filing-${filing.sourceIndex}`} key={filing.sourceIndex}>
                    <td data-label="Filed"><time dateTime={filing.filedIso}>{formatDate(filing.filedIso)}</time><small>source: {filing.filed}</small></td>
                    <td data-label="Form / FY"><strong>{filing.form}</strong><small>{filing.financial_year ? `FY ${filing.financial_year}` : 'No FY field'}</small></td>
                    <td data-label="Source ID"><code>{filing.id}</code></td>
                    <td data-label="Status and raw row">
                      <div className="row-badges">
                        {rowStatus === 'duplicate' && <span className="badge duplicate">Duplicate · excluded</span>}
                        {rowStatus === 'superseded' && <span className="badge superseded">Superseded</span>}
                        {rowStatus === 'revised' && <span className="badge revised">Revised · used</span>}
                        {rowStatus === 'conflict' && <span className="badge conflict">Conflict · review</span>}
                        {rowStatus === 'ok' && filing.form === 'Accounts' && status?.authoritative && <span className="badge neutral">Used</span>}
                        {flaggedIds.has(filing.id) && rowStatus === 'ok' && <span className="badge flagged">Flagged</span>}
                      </div>
                      <details className="raw-row"><summary>Raw row</summary><pre>{rawJson}</pre></details>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {filtered.length > visible.length && <button type="button" className="button secondary show-more" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>Show {Math.min(PAGE_SIZE, filtered.length - visible.length)} more rows</button>}
      </details>
    </section>
  )
}
