import { useEffect, useState } from 'react'
import type { Issue } from '../lib/audit'
import type { AuditEvent } from '../types'
import type { DisplayMode } from '../lib/narrative'
import { formatInr } from '../lib/format'
import { usePagination } from '../lib/usePagination'
import { PaginationControls } from './PaginationControls'

function sourceIds(ids: string[]): string {
  const unique = [...new Set(ids)]
  const shown = unique.slice(0, 12).join(' · ')
  return unique.length > 12 ? `${shown} · …and ${unique.length - 12} more` : shown
}

interface DataQualityProps {
  issues: Issue[]
  auditTrail: AuditEvent[]
  mode: DisplayMode
  onModeChange: (mode: DisplayMode) => void
}

export function DataQuality({ issues: allIssues, auditTrail, mode, onModeChange }: DataQualityProps) {
  const { items: issues, page, pageCount, offset, setPage } = usePagination(allIssues, 12)
  const [auditVisible, setAuditVisible] = useState(30)
  useEffect(() => setAuditVisible(30), [auditTrail])

  return (
    <section className="quality-section section-shell" aria-labelledby="quality-title">
      <div className="section-heading">
        <div><p className="eyebrow">Evidence, not guesswork</p><h2 id="quality-title">What we found — and how we handled it</h2></div>
        <span className="count-badge">{allIssues.length} issue{allIssues.length === 1 ? '' : 's'}</span>
      </div>
      <p className="section-intro">Every transformation is visible. Confidence describes our reading of the supplied data, not a legal conclusion.</p>
      {allIssues.length === 0 ? (
        <div className="empty-state"><strong>No anomalies detected</strong><p>No rule-based issues were found in this input. The raw ledger and input validation are still available below.</p></div>
      ) : (
        <div className="issue-list">
          {issues.map((issue, index) => (
            <article className={`issue-card ${issue.severity}`} key={issue.id}>
              <div className="issue-card-top">
                <div className="issue-labels"><span className={`severity ${issue.severity}`}>{issue.severity}</span><span className="confidence">{issue.confidence} confidence</span></div>
                <span className="issue-number" aria-hidden="true">{String(offset + index + 1).padStart(2, '0')}</span>
              </div>
              <h3>{issue.title}</h3>
              <div className="issue-content">
                <details><summary>Show evidence</summary><ul>{issue.evidence.map((evidence, index) => <li key={`${index}-${evidence}`}>{evidence}</li>)}</ul></details>
                <div><h4>How we handled it</h4><p>{issue.handling}</p></div>
              </div>
              {issue.estimate && (
                <div className="estimate-detail">
                  <div><span>Best estimate</span><strong>{formatInr(issue.estimate.revenueInr)} revenue</strong><small>{formatInr(issue.estimate.profitInr)} profit · read {issue.estimate.fromUnit} as {issue.estimate.toUnit} (×{issue.estimate.multiplier})</small></div>
                  <button type="button" className="text-button" onClick={() => onModeChange(mode === 'estimate' ? 'reported' : 'estimate')}>{mode === 'estimate' ? 'Switch to as reported' : 'Switch to best estimate'}</button>
                </div>
              )}
              {issue.filingIds.length > 0 && <p className="filing-ref">Source: {sourceIds(issue.filingIds)}</p>}
            </article>
          ))}
        </div>
      )}
      <PaginationControls
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
        label="data issues"
        summary={`issues ${offset + 1}–${offset + issues.length} of ${allIssues.length}`}
      />
      <details className="audit-trail">
        <summary>Transformation audit <span>{auditTrail.length} events</span></summary>
        <ol>{auditTrail.slice(0, auditVisible).map((event, index) => <li key={`${index}-${event.type}`}><span className="audit-type">{event.type.replaceAll('_', ' ')}</span><p>{event.message}</p></li>)}</ol>
        {auditVisible < auditTrail.length && <button type="button" className="button secondary show-more" onClick={() => setAuditVisible((count) => count + 30)}>Show {Math.min(30, auditTrail.length - auditVisible)} more audit events</button>}
      </details>
    </section>
  )
}
