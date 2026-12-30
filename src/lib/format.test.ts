import { describe, expect, it } from 'vitest'
import { formatDate, formatInr, formatMargin, formatPercentChange } from './format'

describe('financial formatting', () => {
  it('uses Indian grouping and readable lakh/crore units', () => {
    expect(formatInr(1_840_000)).toBe('₹18.4 lakh')
    expect(formatInr(112_460_000)).toBe('₹11.25 crore')
    expect(formatInr(891_000, 'lakh')).toBe('₹8.91 lakh')
    expect(formatInr(89_100_000)).toBe('₹8.91 crore')
    expect(formatInr(-310_000, 'lakh')).toBe('-₹3.1 lakh')
  })

  it('formats dates and ratios without timezone drift', () => {
    expect(formatDate('2019-10-29')).toBe('29 Oct 2019')
    expect(formatMargin(102_300_000 / 10, 1_124_600_000 / 10)).toBe('9.1%')
    expect(formatPercentChange(200, 100)).toBe('+100.0%')
  })
})
