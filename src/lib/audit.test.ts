import { describe, expect, it } from 'vitest'
import { analyzeData } from './audit'
import { sampleCanonical } from '../test/helpers'

describe('analyzeData', () => {
  it('finds the planted data problems with evidence and handling', () => {
    const issues = analyzeData(sampleCanonical())
    expect(issues.map((issue) => issue.id).sort()).toEqual([
      'duplicate-and-date',
      'late-accounts',
      'loan-chronology',
      'missing-coverage',
      'mixed-units',
      'ownership-gap',
      'revised-accounts',
      'suspected-unit-typo',
      'unsorted-input',
    ])
    for (const issue of issues) {
      expect(issue.evidence.length).toBeGreaterThan(0)
      expect(issue.handling.length).toBeGreaterThan(0)
    }
  })

  it('offers an estimate without changing the reported FY 2023-24 values', () => {
    const canonical = sampleCanonical()
    const issue = analyzeData(canonical).find((item) => item.id === 'suspected-unit-typo')
    expect(issue?.estimate).toMatchObject({ fy: '2023-24', revenueInr: 89_100_000, profitInr: 7_700_000, multiplier: 100, fromUnit: 'lakhs', toUnit: 'crores' })
    expect(canonical.authoritativeAccounts.find((account) => account.fy === '2023-24')?.revenueInr).toBe(891_000)
    expect(issue?.confidence).toBe('medium')
  })

  it('lists both missing Accounts years and missing annual-return years', () => {
    const issue = analyzeData(sampleCanonical()).find((item) => item.id === 'missing-coverage')
    expect(issue?.evidence.join(' ')).toContain('FY 2020-21')
    expect(issue?.evidence.join(' ')).toContain('FY 2018-19')
    expect(issue?.evidence.join(' ')).toContain('FY 2024-25')
  })

  it('describes the loan issue as unverified rather than impossible', () => {
    const issue = analyzeData(sampleCanonical()).find((item) => item.id === 'loan-chronology')
    expect(issue?.handling).toMatch(/filed date is not necessarily the event date/i)
    expect(issue?.evidence.join(' ')).toContain('2019-06-30')
    expect(issue?.evidence.join(' ')).toContain('2020-01-20')
  })
})
