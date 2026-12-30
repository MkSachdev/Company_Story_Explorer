import type { IngestResult, RawFiling, ValidatedDocument, ValidatedFiling } from '../types'
import { parseFiledDate, parseFinancialYear } from './dates'
import { isSafeInr, isUnit } from './units'

export const MAX_FILINGS = 10_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validFinancialYear(value: unknown): value is string | null {
  return value === null || value === undefined || (typeof value === 'string' && parseFinancialYear(value) !== null)
}

export function ingestDataset(input: unknown): IngestResult {
  const errors: string[] = []
  if (!isRecord(input)) return { ok: false, errors: ['Expected a JSON object with company and filings fields.'] }
  if (typeof input.company !== 'string' || input.company.trim() === '') {
    errors.push('company must be a non-empty string.')
  }
  if (input.note !== undefined && typeof input.note !== 'string') errors.push('note must be a string when present.')
  if (!Array.isArray(input.filings)) {
    errors.push('filings must be an array.')
    return { ok: false, errors }
  }
  if (input.filings.length > MAX_FILINGS) {
    errors.push(`filings has ${input.filings.length} rows; the limit is ${MAX_FILINGS.toLocaleString('en-IN')}.`)
    return { ok: false, errors }
  }

  const filings: ValidatedFiling[] = []
  input.filings.forEach((value: unknown, index: number) => {
    const rowStart = errors.length
    const label = `Filing ${index + 1}`
    if (!isRecord(value)) {
      errors.push(`${label} must be an object.`)
      return
    }

    const id = value.id
    const form = value.form
    const filed = value.filed
    const financialYear = value.financial_year ?? null
    if (typeof id !== 'string' || id.trim() === '') errors.push(`${label}: id must be a non-empty string.`)
    if (typeof form !== 'string' || form.trim() === '') errors.push(`${label}: form must be a non-empty string.`)
    if (typeof filed !== 'string') errors.push(`${label}: filed must be a string.`)
    if (!validFinancialYear(financialYear)) errors.push(`${label}: financial_year must be null or a valid FY label such as 2024-25.`)

    let parsedDate: ReturnType<typeof parseFiledDate> | null = null
    if (typeof filed === 'string') {
      parsedDate = parseFiledDate(filed)
      if (!parsedDate.ok) errors.push(`${label}${typeof id === 'string' ? ` (${id})` : ''}: ${parsedDate.error}`)
    }

    if (form === 'Accounts') {
      if (typeof financialYear !== 'string') errors.push(`${label}: Accounts must include a financial_year.`)
      if (!isUnit(value.unit)) errors.push(`${label}: unit must be rupees, lakhs, or crores.`)
      if (typeof value.revenue !== 'number' || !Number.isFinite(value.revenue)) errors.push(`${label}: revenue must be a finite number.`)
      if (typeof value.profit !== 'number' || !Number.isFinite(value.profit)) errors.push(`${label}: profit must be a finite number.`)
      if (isUnit(value.unit) && typeof value.revenue === 'number' && Number.isFinite(value.revenue) && !isSafeInr(value.revenue, value.unit)) {
        errors.push(`${label}: revenue is too large to convert safely to rupees.`)
      }
      if (isUnit(value.unit) && typeof value.profit === 'number' && Number.isFinite(value.profit) && !isSafeInr(value.profit, value.unit)) {
        errors.push(`${label}: profit is too large to convert safely to rupees.`)
      }
    }

    if (errors.length === rowStart && typeof id === 'string' && typeof form === 'string' && typeof filed === 'string' && parsedDate?.ok && validFinancialYear(financialYear)) {
      const filing = {
        ...value,
        id,
        form,
        filed,
        financial_year: financialYear,
        sourceIndex: index,
        filedIso: parsedDate.iso,
        dateFormat: parsedDate.format,
        rawSource: value as RawFiling,
      } as ValidatedFiling
      filings.push(filing)
    }
  })

  if (errors.length > 0) return { ok: false, errors }
  const document: ValidatedDocument = {
    company: input.company as string,
    ...(typeof input.note === 'string' ? { note: input.note } : {}),
    filings,
  }
  return { ok: true, document }
}

export function asRawFiling(value: unknown): RawFiling | null {
  return isRecord(value) ? value as RawFiling : null
}
