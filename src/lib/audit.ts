import type { AccountRecord, CanonicalResult, EventRecord, Unit } from '../types'
import { daysBetween, fyEndIso, parseFinancialYear } from './dates'

export type Severity = 'info' | 'warning' | 'critical'
export type Confidence = 'high' | 'medium' | 'low'

export interface UnitEstimate {
  fy: string
  revenueInr: number
  profitInr: number
  multiplier: number
  fromUnit: Unit
  toUnit: Unit
}

export interface Issue {
  id: string
  title: string
  severity: Severity
  confidence: Confidence
  evidence: string[]
  handling: string
  filingIds: string[]
  sourceIndexes: number[]
  estimate?: UnitEstimate
}

function lakh(valueInr: number): string {
  return (valueInr / 100_000).toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle]
}

function eventField(event: EventRecord, field: string): unknown {
  return event.raw[field]
}

function yearList(years: string[], limit = 12): string {
  const shown = years.slice(0, limit).map((year) => `FY ${year}`).join(', ')
  return years.length > limit ? `${shown}, …and ${years.length - limit} more` : shown
}

function idList(ids: string[], limit = 12): string {
  const unique = [...new Set(ids)]
  const shown = unique.slice(0, limit).join(', ')
  return unique.length > limit ? `${shown}, …and ${unique.length - limit} more` : shown
}

export function analyzeData(canonical: CanonicalResult): Issue[] {
  const issues: Issue[] = []
  const rawFilings = canonical.document.filings
  const accounts = canonical.authoritativeAccounts

  const units = [...new Set(canonical.normalizedAccounts.map((account) => account.unit))].sort()
  if (units.length > 1) {
    issues.push({
      id: 'mixed-units',
      title: `Accounts use ${units.length} different unit${units.length === 1 ? '' : 's'}`,
      severity: 'info',
      confidence: 'high',
      evidence: [`Units found: ${units.join(', ')}.`],
      handling: 'Every Accounts row is converted to integer INR before comparison. The original unit and value remain in the filing ledger.',
      filingIds: canonical.normalizedAccounts.map((account) => account.id),
      sourceIndexes: canonical.normalizedAccounts.map((account) => account.sourceIndex),
    })
  }

  const ids = new Map<string, number>()
  for (const filing of rawFilings) ids.set(filing.id, (ids.get(filing.id) ?? 0) + 1)
  const duplicateIds = [...ids.entries()].filter(([, count]) => count > 1).map(([id]) => id)
  const nonIsoDates = rawFilings.filter((filing) => filing.dateFormat !== 'iso')
  if (duplicateIds.length > 0 || nonIsoDates.length > 0) {
    const evidence: string[] = []
    if (duplicateIds.length > 0) evidence.push(`Duplicate ID${duplicateIds.length === 1 ? '' : 's'}: ${idList(duplicateIds)}.`)
    if (nonIsoDates.length > 0) evidence.push(`Non-ISO date${nonIsoDates.length === 1 ? '' : 's'}: ${nonIsoDates.map((filing) => `${filing.id} (${filing.filed} → ${filing.filedIso})`).join('; ')}.`)
    issues.push({
      id: 'duplicate-and-date',
      title: 'Duplicate rows and mixed date formats',
      severity: 'warning',
      confidence: 'high',
      evidence,
      handling: 'Exact duplicate Accounts rows are collapsed only after date and unit normalization; both raw rows stay in the ledger. Duplicate non-Accounts rows remain visible, and ambiguous dates are rejected instead of guessed.',
      filingIds: [...duplicateIds, ...nonIsoDates.map((filing) => filing.id)],
      sourceIndexes: rawFilings.filter((filing) => duplicateIds.includes(filing.id) || nonIsoDates.includes(filing)).map((filing) => filing.sourceIndex),
    })
  }

  const conflictingAccounts = canonical.accounts.filter((account) => account.status === 'conflict')
  if (conflictingAccounts.length > 0) {
    issues.push({
      id: 'conflicting-accounts',
      title: 'Conflicting Accounts rows need clarification',
      severity: 'critical',
      confidence: 'high',
      evidence: [
        `Conflicting source rows: ${idList(conflictingAccounts.map((account) => account.id))}.`,
        'These rows have repeated IDs with different normalized values or multiple non-revised Accounts rows for the same financial year.',
      ],
      handling: 'The conflicting rows are retained in the ledger but excluded from authoritative calculations. No value is chosen by array order or ID; provide a corrected or explicitly revised filing.',
      filingIds: conflictingAccounts.map((account) => account.id),
      sourceIndexes: conflictingAccounts.map((account) => account.sourceIndex),
    })
  }

  const revisedRows = canonical.accounts.filter((account) => account.status === 'revised' || account.status === 'superseded')
  if (revisedRows.length > 0) {
    const chosen = revisedRows.find((account) => account.status === 'revised')
    const superseded = revisedRows.filter((account) => account.status === 'superseded')
    issues.push({
      id: 'revised-accounts',
      title: 'A revised Accounts filing supersedes an earlier one',
      severity: 'warning',
      confidence: 'high',
      evidence: chosen ? [`${chosen.id} is marked “${chosen.note}” and was filed ${chosen.filed}; it replaces ${idList(superseded.map((account) => account.id))} for ${chosen.fy}.`] : ['Multiple Accounts rows require revision handling.'],
      handling: 'The revised row is authoritative for charts and KPIs. The earlier row and its values remain visible as superseded, never deleted.',
      filingIds: revisedRows.map((account) => account.id),
      sourceIndexes: revisedRows.map((account) => account.sourceIndex),
    })
  }

  if (canonical.auditTrail.some((event) => event.type === 'sorted_chronologically')) {
    issues.push({
      id: 'unsorted-input',
      title: 'The filing array is not in chronological order',
      severity: 'info',
      confidence: 'high',
      evidence: ['At least one later-dated row appears before an earlier-dated row in the source array.'],
      handling: 'Rows are sorted by parsed filed date. Array position and filing ID are never used as a proxy for time.',
      filingIds: rawFilings.map((filing) => filing.id),
      sourceIndexes: rawFilings.map((filing) => filing.sourceIndex),
    })
  }

  if (accounts.length > 1) {
    const first = accounts[0].fyStart
    const last = accounts.at(-1)?.fyStart ?? first
    const accountYears = new Set(accounts.map((account) => account.fy))
    const yearRange: string[] = []
    const missing: string[] = []
    for (let year = first; year <= last; year += 1) {
      const fy = `${year}-${String((year + 1) % 100).padStart(2, '0')}`
      yearRange.push(fy)
      if (!accountYears.has(fy)) missing.push(fy)
    }
    const yearRangeSet = new Set(yearRange)
    const annualReturns = canonical.events.filter((event) => event.form === 'Annual return' && typeof event.raw.financial_year === 'string' && yearRangeSet.has(event.raw.financial_year as string))
    const annualReturnYears = new Set(annualReturns.map((event) => event.raw.financial_year as string))
    const missingAnnualReturns = yearRange.filter((fy) => !annualReturnYears.has(fy))
    if (missing.length > 0 || missingAnnualReturns.length > 0) {
      const evidence = [
        ...(missing.length > 0 ? [`No Accounts row for ${yearList(missing)} in the supplied data.`] : []),
        `Annual returns are present for ${annualReturns.length} of ${yearRange.length} financial years in this range${missingAnnualReturns.length > 0 ? `; missing: ${yearList(missingAnnualReturns)}` : ''}.`,
      ]
      issues.push({
        id: 'missing-coverage',
        title: 'The supplied record has coverage gaps',
        severity: 'warning',
        confidence: 'high',
        evidence,
        handling: 'Missing years are shown as gaps, never as zero revenue or zero profit. This describes the supplied dataset; it does not prove that no filing was made.',
        filingIds: annualReturns.map((event) => event.id),
        sourceIndexes: annualReturns.map((event) => event.sourceIndex),
      })
    }
  }

  for (let index = 1; index < accounts.length - 1; index += 1) {
    const previous = accounts[index - 1]
    const current = accounts[index]
    const next = accounts[index + 1]
    const previousRevenue = previous.revenueInr / 100_000
    const currentRevenue = current.revenueInr / 100_000
    const nextRevenue = next.revenueInr / 100_000
    const margin = current.revenueInr === 0 ? 0 : current.profitInr / current.revenueInr
    if (current.unit === 'lakhs' && currentRevenue > 0 && currentRevenue < previousRevenue * 0.1 && nextRevenue > currentRevenue * 10 && nextRevenue > previousRevenue && margin >= 0 && margin < 0.2) {
      const estimate = {
        fy: current.fy,
        revenueInr: current.revenueInr * 100,
        profitInr: current.profitInr * 100,
        multiplier: 100,
        fromUnit: current.unit,
        toUnit: 'crores' as Unit,
      }
      issues.push({
        id: 'suspected-unit-typo',
        title: `Suspected unit-label mismatch in FY ${current.fy}`,
        severity: 'critical',
        confidence: 'medium',
        evidence: [
          `Reported: ${lakh(current.revenueInr)} lakh revenue and ${lakh(current.profitInr)} lakh profit.`,
          `Neighbouring revenue: ${lakh(previous.revenueInr)} lakh → ${lakh(current.revenueInr)} lakh → ${lakh(next.revenueInr)} lakh.`,
          `The reported margin is ${(margin * 100).toFixed(1)}%; reading the label as ${estimate.toUnit} would give ${lakh(estimate.revenueInr)} lakh revenue.`,
        ],
        handling: `Do not overwrite the source. Show the as-reported view and a clearly labelled best-estimate view (×${estimate.multiplier}, reading ${estimate.fromUnit} as ${estimate.toUnit}), with the reasoning and a toggle. The estimate is not presented as a verified filing.`,
        filingIds: [current.id],
        sourceIndexes: [current.sourceIndex],
        estimate,
      })
    }
  }

  const filingAges = accounts.map((account) => ({ account, days: daysBetween(fyEndIso(account.fyStart), account.filedIso) }))
  const peerMedian = median(filingAges.map((item) => item.days))
  const late = filingAges.filter((item) => item.days > peerMedian + 60)
  if (late.length > 0) {
    issues.push({
      id: 'late-accounts',
      title: late.length === 1 ? 'One Accounts filing is late relative to its peers' : `${late.length} Accounts filings are late relative to their peers`,
      severity: 'warning',
      confidence: 'medium',
      evidence: [
        ...late.slice(0, 12).map(({ account, days }) => `FY ${account.fy} (${account.id}) was filed ${account.filed}, ${days} days after FY end; the peer median is ${peerMedian} days.`),
        ...(late.length > 12 ? [`…and ${late.length - 12} more late Accounts filings.`] : []),
      ],
      handling: 'Flag the relative lateness and ask for the original due date/extension before making a statutory non-compliance claim.',
      filingIds: late.map(({ account }) => account.id),
      sourceIndexes: late.map(({ account }) => account.sourceIndex),
    })
  }

  const registered = canonical.events.filter((event) => event.form === 'Loan registered')
  const repaid = canonical.events.filter((event) => event.form === 'Loan repaid')
  for (const loan of registered) {
    const match = repaid.find((event) => eventField(event, 'lender') === eventField(loan, 'lender') && eventField(event, 'amount_inr') === eventField(loan, 'amount_inr'))
    if (match && match.filedIso < loan.filedIso) {
      const serial = (id: string) => Number(id.replace(/\D/g, ''))
      const others = rawFilings.filter((filing) => filing.id !== match.id)
      const before = others.filter((filing) => serial(filing.id) < serial(match.id)).sort((a, b) => serial(b.id) - serial(a.id))[0]
      const after = others.filter((filing) => serial(filing.id) > serial(match.id)).sort((a, b) => serial(a.id) - serial(b.id))[0]
      const outOfSequence = before && after && daysBetween(match.filedIso, before.filedIso) > 365 && daysBetween(match.filedIso, after.filedIso) > 365
      issues.push({
        id: 'loan-chronology',
        title: 'Loan filings have an apparent chronology conflict',
        severity: 'warning',
        confidence: 'medium',
        evidence: [`${loan.id} “Loan registered” is filed ${loan.filed}; ${match.id} “Loan repaid” is filed ${match.filed}, for the same lender and amount.`, ...(outOfSequence ? [`Inference: ${match.id} is numbered between ${before.id} (${before.filedIso}) and ${after.id} (${after.filedIso}), so its filed year may be a typing error. Check the original document.`] : [])],
        handling: 'The filed date is not necessarily the event date. Keep both events visible, mark the sequence unverified, and exclude it from a confirmed loan timeline until the original documents are checked.',
        filingIds: [loan.id, match.id],
        sourceIndexes: [loan.sourceIndex, match.sourceIndex],
      })
      break
    }
  }

  const returns = canonical.events
    .filter((event) => event.form === 'Annual return' && typeof event.raw.shareholders === 'number' && typeof event.raw.financial_year === 'string')
    .map((event) => ({ event, parts: parseFinancialYear(event.raw.financial_year as string), shareholders: event.raw.shareholders as number }))
    .filter((item): item is { event: EventRecord; parts: NonNullable<ReturnType<typeof parseFinancialYear>>; shareholders: number } => item.parts !== null)
    .sort((a, b) => a.parts.start - b.parts.start)
  const ownershipChanges = returns.slice(1).filter((item, index) => item.shareholders !== returns[index].shareholders)
  const hasTransferForm = rawFilings.some((filing) => filing.form.toLowerCase().includes('transfer'))
  if (ownershipChanges.length > 0 && !hasTransferForm) {
    const change = ownershipChanges[0]
    const previous = returns[returns.indexOf(change) - 1]
    const allotments = canonical.events.filter((event) => event.form === 'Share allotment' && event.filedIso > previous.event.filedIso && event.filedIso <= change.event.filedIso)
    issues.push({
      id: 'ownership-gap',
      title: allotments.length > 0 ? 'Shareholder change is only partly explained' : 'Ownership changes are not explained by the supplied filings',
      severity: 'info',
      confidence: 'low',
      evidence: [`Shareholders changed from ${previous.shareholders} in FY ${previous.parts.label} to ${change.shareholders} in FY ${change.parts.label}; no share-transfer form is present in the supplied data.`, ...allotments.slice(0, 3).map((event) => `${event.id}, a share allotment filed ${event.filed}, may account for new shareholders, but it does not name them.`)],
      handling: 'Treat this as an observation about record coverage, not proof of an irregularity. Ask for transfer filings or the original annual returns.',
      filingIds: [previous.event.id, change.event.id],
      sourceIndexes: [previous.event.sourceIndex, change.event.sourceIndex],
    })
  }

  return issues
}

export function issueForAccount(issues: Issue[], account: AccountRecord): Issue[] {
  const datasetLevelIssues = new Set(['mixed-units', 'unsorted-input', 'missing-coverage'])
  return issues.filter((issue) => !datasetLevelIssues.has(issue.id) && (issue.filingIds.includes(account.id) || issue.estimate?.fy === account.fy))
}
