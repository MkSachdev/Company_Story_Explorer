// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'

afterEach(cleanup)

describe('App', () => {
  it('renders the bundled company story and evidence section immediately', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Tarangini Packaging Private Limited' })).toBeInTheDocument()
    expect(screen.getByText(/From ₹18.4 lakh in FY 2016-17/)).toBeInTheDocument()
    expect(screen.getAllByText(/Suspected unit-label mismatch in FY 2023-24/).length).toBeGreaterThan(0)
    expect(screen.getByText(/Complete filing ledger/)).toBeInTheDocument()
  })

  it('switches between best-estimate and as-reported views', () => {
    render(<App />)
    const reportedButton = screen.getAllByRole('button', { name: 'As reported' })[0]
    fireEvent.click(reportedButton)
    expect(reportedButton).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText(/Best-estimate view is on/)).not.toBeInTheDocument()
  })

  it('shows a useful empty state for a valid dataset with no filings', () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText(/Or paste JSON/), { target: { value: JSON.stringify({ company: 'Empty Co', filings: [] }) } })
    fireEvent.click(screen.getByRole('button', { name: 'Analyze JSON' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Empty Co' })).toBeInTheDocument()
    expect(screen.getByText('No financial years to chart')).toBeInTheDocument()
    expect(screen.getByText('No financial-year story yet')).toBeInTheDocument()
  })

  it('reports invalid JSON without replacing the current story', () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText(/Or paste JSON/), { target: { value: '{not json' } })
    fireEvent.click(screen.getByRole('button', { name: 'Analyze JSON' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Invalid JSON/)
    expect(screen.getByRole('heading', { level: 1, name: 'Tarangini Packaging Private Limited' })).toBeInTheDocument()
  })

  it('paginates long financial-year datasets instead of rendering every year', () => {
    render(<App />)
    const filings = Array.from({ length: 20 }, (_, index) => {
      const year = 2000 + index
      return {
        id: `L${index}`,
        form: 'Accounts',
        filed: `${year + 1}-10-01`,
        financial_year: `${year}-${String((year + 1) % 100).padStart(2, '0')}`,
        unit: 'lakhs',
        revenue: 100 + index,
        profit: 10 + index,
      }
    })
    fireEvent.change(screen.getByLabelText(/Or paste JSON/), { target: { value: JSON.stringify({ company: 'Long Co', filings }) } })
    fireEvent.click(screen.getByRole('button', { name: 'Analyze JSON' }))
    expect(document.querySelectorAll('.year-card')).toHaveLength(12)
    const storyPager = document.querySelector('[aria-label="story years"]') as HTMLElement
    expect(storyPager).not.toBeNull()
    fireEvent.click(within(storyPager).getByRole('button', { name: 'Next' }))
    expect(document.querySelectorAll('.year-card')).toHaveLength(8)
  })

  it('reports schema errors and keeps the current story available', () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText(/Or paste JSON/), { target: { value: JSON.stringify({ company: 'Bad Co', filings: [{ id: 'A1' }] }) } })
    fireEvent.click(screen.getByRole('button', { name: 'Analyze JSON' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/could not read this dataset/)
    expect(screen.getByRole('heading', { level: 1, name: 'Tarangini Packaging Private Limited' })).toBeInTheDocument()
  })
})

describe('App regressions', () => {
  it('hides growth when the first revenue is negative', () => {
    render(<App />)
    const row = (id: string, fy: string, revenue: number) => ({ id, form: 'Accounts', filed: '2021-10-01', financial_year: fy, unit: 'lakhs', revenue, profit: 1 })
    fireEvent.change(screen.getByLabelText(/Or paste JSON/), { target: { value: JSON.stringify({ company: 'Neg Co', filings: [row('A1', '2018-19', -10), row('A2', '2019-20', 10)] }) } })
    fireEvent.click(screen.getByRole('button', { name: 'Analyze JSON' }))
    expect(screen.queryByText('-1.0×')).not.toBeInTheDocument()
  })

  it('mentions the share allotment and the out-of-sequence loan filing', () => {
    render(<App />)
    expect(screen.getAllByText(/may account for new shareholders/).length).toBeGreaterThan(0)
    expect(screen.getByText(/filed year may be a typing error/)).toBeInTheDocument()
  })
})
