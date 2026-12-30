import { describe, expect, it } from 'vitest'
import { analyzeData } from './audit'
import { canonicalize } from './canonical'
import { ingestDataset } from './ingest'

function canonicalFor(filings: unknown[]) {
  const result = ingestDataset({ company: 'Conflict Test', filings })
  if (!result.ok) throw new Error(result.errors.join(' '))
  return canonicalize(result.document)
}

function account(id: string, filed: string, revenue: number, note?: string) {
  return {
    id,
    form: 'Accounts',
    filed,
    financial_year: '2023-24',
    unit: 'lakhs',
    revenue,
    profit: 10,
    ...(note ? { note } : {}),
  }
}

describe('conflicting Accounts handling', () => {
  it('excludes repeated IDs with different values instead of choosing one', () => {
    const canonical = canonicalFor([
      account('DUP', '2024-10-01', 100),
      account('DUP', '2024-11-01', 200),
    ])
    expect(canonical.authoritativeAccounts).toHaveLength(0)
    expect(canonical.normalizedAccounts.every((row) => row.status === 'conflict')).toBe(true)
    expect(canonical.auditTrail.some((event) => event.type === 'conflicting_duplicate')).toBe(true)
    expect(analyzeData(canonical).some((issue) => issue.id === 'conflicting-accounts')).toBe(true)
  })

  it('does not arbitrarily choose between different non-revised rows for one FY', () => {
    const canonical = canonicalFor([
      account('A1', '2024-10-01', 100),
      account('A2', '2024-11-01', 200),
    ])
    expect(canonical.authoritativeAccounts).toHaveLength(0)
    expect(canonical.accounts.every((row) => row.status === 'conflict')).toBe(true)
    expect(analyzeData(canonical).some((issue) => issue.id === 'conflicting-accounts')).toBe(true)
  })

  it('still uses a single explicitly revised row', () => {
    const canonical = canonicalFor([
      account('A1', '2024-10-01', 100),
      account('A2', '2024-11-01', 200, 'Revised'),
    ])
    expect(canonical.authoritativeAccounts).toHaveLength(1)
    expect(canonical.authoritativeAccounts[0].id).toBe('A2')
    expect(canonical.accounts.find((row) => row.id === 'A1')?.status).toBe('superseded')
  })
})
