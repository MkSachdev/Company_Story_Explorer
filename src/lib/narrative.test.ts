import { describe, expect, it } from 'vitest'
import { analyzeData } from './audit'
import { beatForMode, buildNarrative, displayValues } from './narrative'
import { sampleCanonical } from '../test/helpers'

function narrative() {
  const canonical = sampleCanonical()
  return buildNarrative(canonical, analyzeData(canonical))
}

describe('buildNarrative', () => {
  it('builds a continuous year range with an explicit missing year', () => {
    const story = narrative()
    expect(story.years).toHaveLength(9)
    const missing = story.years.find((year) => year.fy === '2020-21')
    expect(missing?.missing).toBe(true)
    expect(missing?.reported).toBeNull()
    expect(missing?.events.map((event) => event.form)).toEqual(['Director left', 'Director joined'])
    expect(displayValues(missing!, 'estimate')).toBeNull()
  })

  it('keeps reported and estimated values separate', () => {
    const story = narrative()
    const year = story.years.find((item) => item.fy === '2023-24')
    expect(year?.reported?.revenueInr).toBe(891_000)
    expect(year?.estimate?.revenueInr).toBe(89_100_000)
    expect(displayValues(year!, 'reported')?.revenueInr).toBe(891_000)
    expect(displayValues(year!, 'estimate')?.revenueInr).toBe(89_100_000)
  })

  it('uses the revised accounts in the narrative', () => {
    const story = narrative()
    expect(story.years.find((year) => year.fy === '2021-22')?.account?.id).toBe('S1171')
    expect(story.latest?.fy).toBe('2024-25')
  })

  it('attaches event-level caveats to the relevant year cards', () => {
    const story = narrative()
    expect(story.years.find((year) => year.fy === '2019-20')?.flags.map((issue) => issue.id)).toContain('loan-chronology')
    expect(story.years.find((year) => year.fy === '2022-23')?.flags.map((issue) => issue.id)).toContain('ownership-gap')
  })

  it('calculates narrative growth from the same view as the chart', () => {
    const story = narrative()
    const current = story.years.find((year) => year.fy === '2024-25')!
    const previous = story.years.find((year) => year.fy === '2023-24')!
    expect(beatForMode(current, previous, 'estimate')).toContain('+26.2%')
    expect(beatForMode(current, previous, 'reported')).toContain('+12521.8%')
  })
})
