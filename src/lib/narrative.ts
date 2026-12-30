import type { AccountRecord, CanonicalResult, EventRecord } from '../types'
import type { Issue } from './audit'
import { issueForAccount } from './audit'
import { financialYearLabel, fyFromDate } from './dates'
import { formatInr, formatMargin, formatPercentChange } from './format'

export type DisplayMode = 'estimate' | 'reported'

export interface FinancialValues {
  revenueInr: number
  profitInr: number
  source: 'reported' | 'estimate'
}

export interface YearStory {
  fy: string
  fyStart: number
  account: AccountRecord | null
  reported: FinancialValues | null
  estimate: FinancialValues | null
  events: EventRecord[]
  flags: Issue[]
  missing: boolean
  beat: string
}

export interface Narrative {
  company: string
  years: YearStory[]
  first: AccountRecord | null
  latest: AccountRecord | null
  issues: Issue[]
}

function values(account: AccountRecord, source: 'reported' | 'estimate', estimate?: Issue['estimate']): FinancialValues {
  return {
    revenueInr: estimate ? estimate.revenueInr : account.revenueInr,
    profitInr: estimate ? estimate.profitInr : account.profitInr,
    source,
  }
}

function eventYear(event: EventRecord): string {
  if (typeof event.raw.financial_year === 'string') return event.raw.financial_year
  return fyFromDate(event.filedIso)
}

export function displayValues(year: YearStory, mode: DisplayMode): FinancialValues | null {
  if (mode === 'estimate' && year.estimate) return year.estimate
  return year.reported
}

export function beatForMode(year: YearStory, previousYear: YearStory | null, mode: DisplayMode): string {
  const current = displayValues(year, mode)
  if (!year.account || !current) return `No Accounts row is present for FY ${year.fy} in the supplied data. This is a gap, not zero revenue or zero profit.`
  const account = year.account
  if (mode === 'estimate' && year.estimate) {
    return `The unit label looks inconsistent with neighbouring years. Our best estimate for FY ${year.fy} is revenue of ${formatInr(current.revenueInr)} and profit of ${formatInr(current.profitInr)}. The filed figures stay available under As reported.`
  }
  if (mode === 'reported' && year.estimate) {
    return `As reported, FY ${year.fy} shows revenue of ${formatInr(current.revenueInr)} and profit of ${formatInr(current.profitInr)}. The suspected unit-label mismatch remains flagged; switch to Best estimate to compare the alternative view.`
  }
  if (account.status === 'revised') {
    return `Revised accounts are used for FY ${year.fy}. Revenue is ${formatInr(current.revenueInr)} and profit is ${formatInr(current.profitInr)}; the earlier filing remains in the audit trail.`
  }
  if (current.profitInr < 0) {
    return `FY ${year.fy} shows revenue of ${formatInr(current.revenueInr)} with a loss of ${formatInr(Math.abs(current.profitInr))}; the margin is negative.`
  }
  const previous = previousYear ? displayValues(previousYear, mode) : null
  if (previous) {
    const change = formatPercentChange(current.revenueInr, previous.revenueInr)
    const caveat = mode === 'reported' && previousYear?.estimate ? ` Treat this change with caution: the FY ${previousYear.fy} figure it compares with looks wrong.` : ''
    return `Revenue changed ${change} from the previous available year, to ${formatInr(current.revenueInr)}. Profit is ${formatInr(current.profitInr)} (margin ${formatMargin(current.profitInr, current.revenueInr)}).${caveat}`
  }
  return `The first Accounts row in the supplied record shows revenue of ${formatInr(current.revenueInr)} and profit of ${formatInr(current.profitInr)}.`
}

export function buildNarrative(canonical: CanonicalResult, issues: Issue[]): Narrative {
  const accounts = canonical.authoritativeAccounts
  const first = accounts[0] ?? null
  const latest = accounts.at(-1) ?? null
  const years: YearStory[] = []
  if (first && latest) {
    const accountsByStart = new Map(accounts.map((account) => [account.fyStart, account]))
    const eventsByYear = new Map<string, EventRecord[]>()
    for (const event of canonical.events) {
      const fy = eventYear(event)
      const group = eventsByYear.get(fy) ?? []
      group.push(event)
      eventsByYear.set(fy, group)
    }
    const estimateIssues = new Map(issues.filter((issue) => issue.estimate).map((issue) => [issue.estimate!.fy, issue]))
    const conflictIssue = issues.find((issue) => issue.id === 'conflicting-accounts')
    const conflictByYear = new Map<string, Issue[]>()
    if (conflictIssue) {
      for (const account of canonical.normalizedAccounts.filter((item) => item.status === 'conflict')) {
        const group = conflictByYear.get(account.fy) ?? []
        group.push(conflictIssue)
        conflictByYear.set(account.fy, group)
      }
    }

    for (let start = first.fyStart; start <= latest.fyStart; start += 1) {
      const fy = financialYearLabel(start)
      const account = accountsByStart.get(start) ?? null
      const estimateIssue = account ? estimateIssues.get(account.fy) : undefined
      const estimate = account && estimateIssue?.estimate ? values(account, 'estimate', estimateIssue.estimate) : null
      const events = eventsByYear.get(fy) ?? []
      const accountFlags = account ? issueForAccount(issues, account) : []
      const eventFlags = issues.filter((issue) => !['mixed-units', 'unsorted-input', 'missing-coverage', 'conflicting-accounts'].includes(issue.id) && events.some((event) => issue.filingIds.includes(event.id)))
      const conflictFlags = conflictByYear.get(fy) ?? []
      const hasMissingCoverageIssue = issues.some((issue) => issue.id === 'missing-coverage')
      const flags = account || events.length > 0 || conflictFlags.length > 0
        ? [...new Map([...accountFlags, ...eventFlags, ...conflictFlags].map((issue) => [issue.id, issue])).values()]
        : []
      if (!account && hasMissingCoverageIssue && !flags.some((issue) => issue.id === 'missing-coverage')) {
        flags.push(...issues.filter((issue) => issue.id === 'missing-coverage'))
      }
      years.push({
        fy,
        fyStart: start,
        account,
        reported: account ? values(account, 'reported') : null,
        estimate,
        events,
        flags,
        missing: account === null,
        beat: '',
      })
    }
  }

  let previousYear: YearStory | null = null
  for (const year of years) {
    year.beat = beatForMode(year, previousYear, 'estimate')
    if (year.account) previousYear = year
  }
  return { company: canonical.document.company, years, first, latest, issues }
}
