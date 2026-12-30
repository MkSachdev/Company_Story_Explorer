import type { DisplayMode, YearStory } from '../lib/narrative'
import { beatForMode } from '../lib/narrative'
import { eventDate, eventDetails } from '../lib/events'
import { formatInr } from '../lib/format'
import { usePagination } from '../lib/usePagination'
import { PaginationControls } from './PaginationControls'

interface StoryTimelineProps {
  years: YearStory[]
  mode: DisplayMode
}

export function StoryTimeline({ years: allYears, mode }: StoryTimelineProps) {
  const { items: years, page, pageCount, offset, setPage } = usePagination(allYears, 12)
  if (allYears.length === 0) {
    return (
      <section className="story-section section-shell" aria-labelledby="story-title">
        <div className="section-heading"><div><p className="eyebrow">The story</p><h2 id="story-title">Year by year</h2></div></div>
        <div className="empty-state"><strong>No financial-year story yet</strong><p>The supplied dataset has no usable Accounts rows. You can still inspect the complete filing ledger below.</p></div>
      </section>
    )
  }

  const previousYears: (YearStory | null)[] = []
  let previousYear: YearStory | null = null
  allYears.forEach((year, index) => {
    previousYears[index] = previousYear
    if (year.account) previousYear = year
  })

  return (
    <section className="story-section section-shell" aria-labelledby="story-title">
      <div className="section-heading">
        <div><p className="eyebrow">The story</p><h2 id="story-title">What happened, year by year</h2></div>
        <p className="section-intro">A financial year ends on 31 March. Events without a stated year are placed by the date they were filed.</p>
      </div>
      <nav className="year-rail" aria-label="Jump to a financial year">
        {years.map((year) => <a href={`#fy-${year.fy}`} key={year.fy} className={year.missing ? 'missing' : ''}>FY {year.fy.slice(2)}{year.missing && <span aria-label="missing"> ·</span>}</a>)}
      </nav>
      <div className="timeline">
        {years.map((year, index) => {
          const previousYear = previousYears[offset + index] ?? null
          const isEstimate = mode === 'estimate' && year.estimate !== null
          const status = year.missing ? 'Gap in supplied data' : isEstimate ? 'Best-estimate view' : year.account?.status === 'revised' ? 'Revised filing used' : year.account && year.account.profitInr < 0 ? 'Loss year' : 'Accounts available'
          return (
            <article className={`year-card ${year.missing ? 'is-missing' : ''}`} id={`fy-${year.fy}`} key={year.fy}>
              <div className="year-card-heading">
                <div><p className="year-kicker">Financial year</p><h3>FY {year.fy}</h3></div>
                <span className={`badge ${year.missing ? 'missing' : isEstimate ? 'estimate' : year.account?.status === 'revised' ? 'revised' : year.account && year.account.profitInr < 0 ? 'loss' : 'neutral'}`}>{status}</span>
              </div>
              <p className="year-beat">{beatForMode(year, previousYear, mode)}</p>
              {isEstimate && <p className="inline-caveat">Reported as {formatInr(year.reported!.revenueInr)} revenue. The text above uses our estimate.</p>}
              {year.events.length > 0 && (
                <div className="year-events">
                  <h4>Also in the filing record</h4>
                  <ul>
                    {year.events.map((event) => (
                      <li key={`${event.sourceIndex}-${event.id}`}>
                        <span className="event-date">{eventDate(event)}</span>
                        <div><strong>{event.form}</strong><p>{eventDetails(event)}</p><small>{event.id} · filed {event.filed}</small></div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {year.flags.length > 0 && (
                <div className="year-flags" aria-label="Data notes for this year">
                  {year.flags.map((issue) => <span className={`flag ${issue.severity}`} key={issue.id} title={issue.handling}>{issue.title}</span>)}
                </div>
              )}
            </article>
          )
        })}
      </div>
      <PaginationControls
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
        label="story years"
        summary={`years ${offset + 1}–${offset + years.length} of ${allYears.length}`}
      />
    </section>
  )
}
