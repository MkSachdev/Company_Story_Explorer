import { describe, expect, it } from 'vitest'
import { sampleCanonical } from '../test/helpers'

describe('canonicalize', () => {
  it('converts every unit to integer INR without changing the source', () => {
    const canonical = sampleCanonical()
    expect(canonical.normalizedAccounts.find((account) => account.id === 'S1014')?.revenueInr).toBe(1_840_000)
    expect(canonical.normalizedAccounts.find((account) => account.id === 'S1042')?.revenueInr).toBe(9_640_000)
    expect(canonical.normalizedAccounts.find((account) => account.id === 'S1204')?.revenueInr).toBe(63_800_000)
    expect(canonical.normalizedAccounts.find((account) => account.id === 'S1239')?.revenueInr).toBe(891_000)
    expect(canonical.document.filings.find((filing) => filing.id === 'S1239')?.unit).toBe('lakhs')
  })

  it('collapses only the exact duplicate and retains its raw row', () => {
    const canonical = sampleCanonical()
    expect(canonical.normalizedAccounts).toHaveLength(10)
    expect(canonical.accounts).toHaveLength(9)
    expect(canonical.authoritativeAccounts).toHaveLength(8)
    const duplicates = canonical.normalizedAccounts.filter((account) => account.id === 'S1081')
    expect(duplicates).toHaveLength(2)
    expect(duplicates.filter((account) => account.status === 'duplicate')).toHaveLength(1)
    expect(canonical.document.filings.filter((filing) => filing.id === 'S1081')).toHaveLength(2)
  })

  it('uses the revised FY 2021-22 filing and marks the earlier row superseded', () => {
    const canonical = sampleCanonical()
    const authoritative = canonical.authoritativeAccounts.find((account) => account.fy === '2021-22')
    expect(authoritative?.id).toBe('S1171')
    expect(authoritative?.revenueInr).toBe(41_290_000)
    expect(canonical.accounts.find((account) => account.id === 'S1166')?.status).toBe('superseded')
  })

  it('sorts events by parsed dates rather than source order', () => {
    const canonical = sampleCanonical()
    expect(canonical.events[0].id).toBe('S1001')
    expect(canonical.events.find((event) => event.id === 'S1190')?.filedIso).toBe('2019-06-30')
    const positions = canonical.events.map((event) => event.filedIso)
    expect(positions).toEqual([...positions].sort())
    expect(canonical.auditTrail.some((event) => event.type === 'sorted_chronologically')).toBe(true)
  })
})
