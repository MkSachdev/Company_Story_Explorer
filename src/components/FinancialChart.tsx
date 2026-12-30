import type { DisplayMode, YearStory } from '../lib/narrative'
import { displayValues } from '../lib/narrative'
import { formatInr, formatMargin } from '../lib/format'
import { usePagination } from '../lib/usePagination'
import { PaginationControls } from './PaginationControls'

export type ChartUnit = 'auto' | 'lakh' | 'crore'

interface FinancialChartProps {
  years: YearStory[]
  mode: DisplayMode
  unit: ChartUnit
  onModeChange: (mode: DisplayMode) => void
  onUnitChange: (unit: ChartUnit) => void
}

interface ChartRow {
  year: YearStory
  revenue: number | null
  profit: number | null
  divisor: number
  resolvedUnit: 'lakh' | 'crore'
}

function shortYear(fy: string): string {
  return `FY ${fy.slice(2)}`
}

function axisLabel(value: number, unit: 'lakh' | 'crore'): string {
  const rounded = Math.abs(value) >= 100 ? value.toFixed(0) : value.toFixed(1)
  return `${rounded} ${unit === 'crore' ? 'cr' : 'lakh'}`
}

export function FinancialChart({ years: allYears, mode, unit, onModeChange, onUnitChange }: FinancialChartProps) {
  const { items: years, page, pageCount, offset, setPage } = usePagination(allYears, 12)
  const largest = years.reduce((maximum, year) => {
    const values = displayValues(year, mode)
    return values ? Math.max(maximum, Math.abs(values.revenueInr), Math.abs(values.profitInr)) : maximum
  }, 0)
  const resolvedUnit: 'lakh' | 'crore' = unit === 'auto' ? (largest >= 10_000_000 ? 'crore' : 'lakh') : unit
  const divisor = resolvedUnit === 'crore' ? 10_000_000 : 100_000
  const rows: ChartRow[] = years.map((year) => {
    const values = displayValues(year, mode)
    return {
      year,
      revenue: values ? values.revenueInr / divisor : null,
      profit: values ? values.profitInr / divisor : null,
      divisor,
      resolvedUnit,
    }
  })
  const estimateYears = years.filter((year) => year.estimate !== null)
  const hasEstimate = estimateYears.length > 0

  if (allYears.length === 0) {
    return (
      <section className="chart-section section-shell" aria-labelledby="chart-title">
        <div className="section-heading"><div><p className="eyebrow">The numbers</p><h2 id="chart-title">Revenue and profit</h2></div></div>
        <div className="empty-state"><strong>No financial years to chart</strong><p>Add accounts filings with a financial year, revenue, profit and unit to build the story.</p></div>
      </section>
    )
  }

  const width = 760
  const height = 350
  const margin = { top: 28, right: 18, bottom: 64, left: 66 }
  const plotWidth = width - margin.left - margin.right
  const plotHeight = height - margin.top - margin.bottom
  const slot = plotWidth / rows.length
  const maxValue = rows.reduce((maximum, row) => Math.max(maximum, row.revenue ?? 0, row.profit ?? 0), 1)
  const minValue = rows.reduce((minimum, row) => Math.min(minimum, row.revenue ?? 0, row.profit ?? 0), 0)
  const range = maxValue - minValue || 1
  const y = (value: number) => margin.top + ((maxValue - value) / range) * plotHeight
  const zeroY = y(0)
  const x = (index: number) => margin.left + slot * (index + 0.5)
  const barWidth = Math.min(38, slot * 0.42)
  const ticks = Array.from({ length: 4 }, (_, index) => minValue + (range * index) / 3)

  let profitPath = ''
  let drawing = false
  rows.forEach((row, index) => {
    if (row.profit === null) {
      drawing = false
      return
    }
    profitPath += `${drawing ? 'L' : 'M'} ${x(index)} ${y(row.profit)} `
    drawing = true
  })

  return (
    <section className="chart-section section-shell" aria-labelledby="chart-title">
      <div className="section-heading chart-heading">
        <div>
          <p className="eyebrow">The numbers</p>
          <h2 id="chart-title">Revenue and profit, year by year</h2>
          <p className="section-intro">Bars show revenue; the line shows profit. Negative profit drops below the zero line. Gaps are not zero.</p>
        </div>
        <div className="chart-controls">
          <div className="segmented" aria-label="Financial value view">
            <button type="button" aria-pressed={mode === 'estimate'} onClick={() => onModeChange('estimate')}>Best estimate</button>
            <button type="button" aria-pressed={mode === 'reported'} onClick={() => onModeChange('reported')}>As reported</button>
          </div>
          <div className="unit-control" aria-label="Chart units">
            {(['auto', 'lakh', 'crore'] as ChartUnit[]).map((option) => (
              <button type="button" key={option} aria-pressed={unit === option} onClick={() => onUnitChange(option)}>{option === 'auto' ? 'Auto' : option === 'lakh' ? '₹ lakh' : '₹ crore'}</button>
            ))}
          </div>
        </div>
      </div>

      {mode === 'estimate' && hasEstimate && (
        <div className="estimate-notice" role="note">
          <strong>Best-estimate view is on.</strong> {estimateYears.map((year) => `FY ${year.fy}`).join(', ')} uses a suspected unit-label correction. Switch to <button type="button" onClick={() => onModeChange('reported')}>As reported</button> to see the filed values; the issue remains flagged below.
        </div>
      )}

      <div className="legend" aria-label="Chart legend">
        <span><i className="legend-swatch revenue" /> Revenue</span>
        <span><i className="legend-line profit" /> Profit</span>
        {hasEstimate && <span><i className="legend-swatch estimate" /> Best estimate</span>}
        <span><i className="legend-swatch missing" /> No accounts row</span>
      </div>

      <div className="desktop-chart">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby="financial-chart-title financial-chart-description">
          <title id="financial-chart-title">Revenue and profit by financial year</title>
          <desc id="financial-chart-description">A bar and line chart of the selected financial values. The same information is available in the table below.</desc>
          <defs>
            <pattern id="estimate-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <rect width="8" height="8" fill="#f3e5bd" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="#b7791f" strokeWidth="3" />
            </pattern>
          </defs>
          {ticks.map((tick, index) => (
            <g key={index}>
              <line className="chart-grid" x1={margin.left} x2={width - margin.right} y1={y(tick)} y2={y(tick)} />
              <text className="axis-label" x={margin.left - 10} y={y(tick) + 4} textAnchor="end">{axisLabel(tick, resolvedUnit)}</text>
            </g>
          ))}
          <line className="zero-line" x1={margin.left} x2={width - margin.right} y1={zeroY} y2={zeroY} />
          {rows.map((row, index) => {
            const isEstimate = mode === 'estimate' && row.year.estimate !== null
            const barTop = row.revenue === null ? 0 : Math.min(zeroY, y(row.revenue))
            const barHeight = row.revenue === null || row.revenue === 0 ? 0 : Math.max(2, Math.abs(zeroY - y(row.revenue)))
            return (
              <g key={row.year.fy}>
                {row.revenue !== null ? (
                  <rect className={`revenue-bar${row.revenue < 0 ? ' negative' : ''}${isEstimate ? ' estimate-bar' : ''}`} x={x(index) - barWidth / 2} y={barTop} width={barWidth} height={barHeight} rx="5" />
                ) : (
                  <g className="missing-chart-slot">
                    <line x1={x(index)} x2={x(index)} y1={margin.top + 12} y2={height - margin.bottom - 12} />
                    <text x={x(index)} y={zeroY - 12} textAnchor="middle">No accounts</text>
                  </g>
                )}
                {row.profit !== null && <circle className={row.profit < 0 ? 'profit-point negative' : 'profit-point'} cx={x(index)} cy={y(row.profit)} r="5"><title>FY {row.year.fy} profit: {formatInr(row.profit * divisor, resolvedUnit)}</title></circle>}
                <text className="x-label" x={x(index)} y={height - 22} textAnchor="middle">{shortYear(row.year.fy)}</text>
              </g>
            )
          })}
          {profitPath && <path className="profit-line" d={profitPath} />}
          <text className="axis-title" x={margin.left} y={14}>₹ {resolvedUnit === 'crore' ? 'crore' : 'lakh'}</text>
        </svg>
      </div>

      <div className="mobile-chart">
        {rows.map((row) => {
          const values = displayValues(row.year, mode)
          const isEstimate = mode === 'estimate' && row.year.estimate !== null
          const barPercent = row.revenue === null || row.revenue === 0 || maxValue === 0 ? 0 : Math.max(3, (Math.abs(row.revenue) / maxValue) * 100)
          return (
            <article className={`mobile-year ${row.year.missing ? 'is-missing' : ''}`} key={row.year.fy}>
              <div className="mobile-year-heading"><h3>FY {row.year.fy}</h3>{row.year.account?.status === 'revised' && <span className="badge revised">Revised</span>}{isEstimate && <span className="badge estimate">Estimate</span>}</div>
              {values && row.revenue !== null && row.profit !== null ? (
                <>
                  <div className="mobile-metric"><span>Revenue</span><strong>{formatInr(values.revenueInr, resolvedUnit)}</strong></div>
                  <div className="mobile-bar-track" aria-hidden="true"><div className={isEstimate ? 'mobile-bar estimate' : 'mobile-bar'} style={{ width: `${barPercent}%` }} /></div>
                  <div className="mobile-metric"><span>Profit</span><strong className={values.profitInr < 0 ? 'negative-text' : ''}>{formatInr(values.profitInr, resolvedUnit)}</strong><span className="margin-label">{formatMargin(values.profitInr, values.revenueInr)} margin</span></div>
                </>
              ) : <p className="missing-copy">No Accounts row in the supplied data. This is a gap, not zero.</p>}
            </article>
          )
        })}
      </div>

      <details className="chart-table">
        <summary>View the numbers as a table</summary>
        <div className="table-scroll">
          <table>
            <thead><tr><th scope="col">Financial year</th><th scope="col">Revenue</th><th scope="col">Profit</th><th scope="col">Margin</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {rows.map((row) => {
                const values = displayValues(row.year, mode)
                const status = row.year.missing ? 'Missing from supplied data' : mode === 'estimate' && row.year.estimate ? `Best estimate · reported ${formatInr(row.year.reported!.revenueInr)}` : row.year.account?.status === 'revised' ? 'Revised filing used' : row.year.account && row.year.account.profitInr < 0 ? 'Loss' : 'As reported'
                return (
                  <tr key={row.year.fy}>
                    <th scope="row">FY {row.year.fy}</th>
                    <td>{values ? formatInr(values.revenueInr, resolvedUnit) : '—'}</td>
                    <td className={values && values.profitInr < 0 ? 'negative-text' : ''}>{values ? formatInr(values.profitInr, resolvedUnit) : '—'}</td>
                    <td>{values ? formatMargin(values.profitInr, values.revenueInr) : '—'}</td>
                    <td>{status}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </details>
      <PaginationControls
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
        label="chart years"
        summary={`years ${offset + 1}–${offset + years.length} of ${allYears.length}`}
      />
    </section>
  )
}
