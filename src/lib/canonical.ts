import type { AccountRecord, AuditEvent, CanonicalResult, EventRecord, RowStatus, ValidatedDocument, ValidatedFiling } from '../types'
import { parseFinancialYear } from './dates'
import { toInr } from './units'

function noteOf(filing: ValidatedFiling): string | undefined {
  return typeof filing.note === 'string' ? filing.note : undefined
}

function makeAccount(filing: ValidatedFiling): AccountRecord {
  const parts = parseFinancialYear(filing.financial_year as string)
  if (!parts) throw new Error(`Validated Accounts row has an invalid financial year: ${filing.id}`)
  const unit = filing.unit as AccountRecord['unit']
  return {
    sourceIndex: filing.sourceIndex,
    id: filing.id,
    fy: parts.label,
    fyStart: parts.start,
    filed: filing.filed,
    filedIso: filing.filedIso,
    unit,
    revenueInr: toInr(filing.revenue as number, unit),
    profitInr: toInr(filing.profit as number, unit),
    ...(noteOf(filing) ? { note: noteOf(filing) } : {}),
    raw: filing,
    status: 'ok',
    authoritative: false,
  }
}

function sameAccount(a: AccountRecord, b: AccountRecord): boolean {
  return a.fy === b.fy && a.filedIso === b.filedIso && a.unit === b.unit && a.revenueInr === b.revenueInr && a.profitInr === b.profitInr && a.note === b.note
}

function byChronology(a: { filedIso: string; sourceIndex: number }, b: { filedIso: string; sourceIndex: number }): number {
  return a.filedIso.localeCompare(b.filedIso) || a.sourceIndex - b.sourceIndex
}

function byFinancialYear(a: AccountRecord, b: AccountRecord): number {
  return a.fyStart - b.fyStart || byChronology(a, b)
}

function isRevised(account: AccountRecord): boolean {
  return account.note?.toLowerCase().includes('revised') ?? false
}

function markConflict(group: AccountRecord[]): void {
  for (const account of group) {
    if (account.status === 'duplicate') continue
    account.status = 'conflict'
    account.authoritative = false
  }
}

export function canonicalize(document: ValidatedDocument): CanonicalResult {
  const auditTrail: AuditEvent[] = []
  const normalizedAccounts = document.filings
    .filter((filing) => filing.form === 'Accounts')
    .map(makeAccount)

  for (const filing of document.filings) {
    if (filing.dateFormat !== 'iso') {
      auditTrail.push({
        type: 'date_normalized',
        message: `${filing.id}: ${filing.filed} parsed as ${filing.filedIso} using unambiguous DD/MM/YYYY.`,
        filingIds: [filing.id],
        sourceIndexes: [filing.sourceIndex],
      })
    }
  }

  const units = [...new Set(normalizedAccounts.map((account) => account.unit))]
  for (const unit of units) {
    const accounts = normalizedAccounts.filter((account) => account.unit === unit)
    auditTrail.push({
      type: 'unit_normalized',
      message: `${accounts.length} Accounts row${accounts.length === 1 ? '' : 's'} filed in ${unit}; converted to integer INR.`,
      filingIds: accounts.map((account) => account.id),
      sourceIndexes: accounts.map((account) => account.sourceIndex),
    })
  }

  // First resolve duplicate IDs. Exact normalized duplicates can be collapsed;
  // conflicting values must never be silently resolved by array order or ID.
  const byId = new Map<string, AccountRecord[]>()
  for (const account of normalizedAccounts) {
    const group = byId.get(account.id) ?? []
    group.push(account)
    byId.set(account.id, group)
  }

  for (const group of byId.values()) {
    if (group.length < 2) continue
    const keeper = group[0]
    let hasConflict = false
    for (const duplicate of group.slice(1)) {
      if (!hasConflict && sameAccount(keeper, duplicate)) {
        duplicate.status = 'duplicate'
        duplicate.authoritative = false
        duplicate.duplicateOfSourceIndex = keeper.sourceIndex
        auditTrail.push({
          type: 'duplicate_removed',
          message: `${duplicate.id} is an exact duplicate after date/unit normalization; the raw row is retained and the duplicate is excluded from calculations.`,
          filingIds: [keeper.id, duplicate.id],
          sourceIndexes: [keeper.sourceIndex, duplicate.sourceIndex],
        })
      } else {
        hasConflict = true
      }
    }
    if (hasConflict) {
      markConflict(group)
      auditTrail.push({
        type: 'conflicting_duplicate',
        message: `${keeper.id} repeats an ID with different normalized values; conflicting rows are retained but excluded from authoritative calculations.`,
        filingIds: group.map((account) => account.id),
        sourceIndexes: group.map((account) => account.sourceIndex),
      })
    }
  }

  const accounts = normalizedAccounts.filter((account) => account.status !== 'duplicate').sort(byFinancialYear)
  const eligibleAccounts = accounts.filter((account) => account.status !== 'conflict')
  const byFinancialYearGroup = new Map<string, AccountRecord[]>()
  for (const account of eligibleAccounts) {
    const group = byFinancialYearGroup.get(account.fy) ?? []
    group.push(account)
    byFinancialYearGroup.set(account.fy, group)
  }

  for (const group of byFinancialYearGroup.values()) {
    if (group.length === 1) {
      group[0].authoritative = true
      continue
    }

    const revised = group.filter(isRevised)
    if (revised.length === 1) {
      const chosen = revised[0]
      chosen.authoritative = true
      chosen.status = 'revised'
      for (const account of group) {
        if (account === chosen) continue
        account.authoritative = false
        account.status = 'superseded'
      }
      auditTrail.push({
        type: 'revision_applied',
        message: `${chosen.id} (${chosen.note ?? 'Revised'}) is used for ${chosen.fy}; earlier Accounts rows remain visible as superseded.`,
        filingIds: group.map((account) => account.id),
        sourceIndexes: group.map((account) => account.sourceIndex),
      })
      continue
    }

    // Multiple revised rows or multiple non-revised rows for one FY are
    // ambiguous. Keep every row visible, but do not invent an authoritative value.
    markConflict(group)
    auditTrail.push({
      type: 'conflicting_duplicate',
      message: revised.length > 1
        ? `Multiple different revised Accounts rows exist for ${group[0].fy}; all are retained and excluded pending clarification.`
        : `Multiple different Accounts rows exist for ${group[0].fy} without a single revised filing; all are retained and excluded pending clarification.`,
      filingIds: group.map((account) => account.id),
      sourceIndexes: group.map((account) => account.sourceIndex),
    })
  }

  const authoritativeAccounts = accounts.filter((account) => account.authoritative).sort(byFinancialYear)
  const events: EventRecord[] = document.filings
    .filter((filing) => filing.form !== 'Accounts')
    .map((filing) => ({
      sourceIndex: filing.sourceIndex,
      id: filing.id,
      form: filing.form,
      filed: filing.filed,
      filedIso: filing.filedIso,
      raw: filing,
    }))
    .sort(byChronology)

  const hasInversion = document.filings.some((filing, index) => index > 0 && filing.filedIso < document.filings[index - 1].filedIso)
  if (hasInversion) {
    auditTrail.push({
      type: 'sorted_chronologically',
      message: 'The input array was not chronological; events and accounts are sorted by parsed filed date, not array position or ID.',
      filingIds: document.filings.map((filing) => filing.id),
      sourceIndexes: document.filings.map((filing) => filing.sourceIndex),
    })
  }

  const accountBySource = new Map(normalizedAccounts.map((account) => [account.sourceIndex, account]))
  const rowStatuses: RowStatus[] = document.filings.map((filing) => {
    const account = accountBySource.get(filing.sourceIndex)
    return account
      ? { sourceIndex: filing.sourceIndex, status: account.status, authoritative: account.authoritative }
      : { sourceIndex: filing.sourceIndex, status: 'ok', authoritative: false }
  })

  return { document, normalizedAccounts, accounts, authoritativeAccounts, events, auditTrail, rowStatuses }
}
