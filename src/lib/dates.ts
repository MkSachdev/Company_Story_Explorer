export type DateParseResult =
  | { ok: true; iso: string; format: 'iso' | 'dd/mm/yyyy' }
  | { ok: false; error: string }

function validDateParts(year: number, month: number, day: number): boolean {
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1) return false
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function isoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function parseFiledDate(value: string): DateParseResult {
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (isoMatch) {
    const year = Number(isoMatch[1])
    const month = Number(isoMatch[2])
    const day = Number(isoMatch[3])
    if (!validDateParts(year, month, day)) return { ok: false, error: `Invalid calendar date: ${value}` }
    return { ok: true, iso: isoDate(year, month, day), format: 'iso' }
  }

  const slashMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  if (slashMatch) {
    const day = Number(slashMatch[1])
    const month = Number(slashMatch[2])
    const year = Number(slashMatch[3])
    if (day <= 12 && month <= 12) {
      return { ok: false, error: `Ambiguous date ${value}; use YYYY-MM-DD so day and month are not guessed` }
    }
    if (!validDateParts(year, month, day)) return { ok: false, error: `Invalid DD/MM/YYYY date: ${value}` }
    return { ok: true, iso: isoDate(year, month, day), format: 'dd/mm/yyyy' }
  }

  return { ok: false, error: `Unsupported date ${value}; expected YYYY-MM-DD or unambiguous DD/MM/YYYY` }
}

export interface FinancialYearParts {
  start: number
  label: string
}

export function parseFinancialYear(value: string): FinancialYearParts | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value)
  if (!match) return null
  const start = Number(match[1])
  const end = Number(match[2])
  if (start < 1000 || end !== (start + 1) % 100) return null
  return { start, label: value }
}

export function financialYearLabel(start: number): string {
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}

export function fyFromDate(iso: string): string {
  const year = Number(iso.slice(0, 4))
  const month = Number(iso.slice(5, 7))
  return financialYearLabel(month >= 4 ? year : year - 1)
}

export function fyEndIso(start: number): string {
  return `${start + 1}-03-31`
}

export function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T00:00:00Z`)
  const to = Date.parse(`${toIso}T00:00:00Z`)
  return Math.round((to - from) / 86_400_000)
}
