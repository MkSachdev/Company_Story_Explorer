import type { EventRecord } from '../types'
import { formatDate, formatInr } from './format'

function count(value: unknown): string {
  return typeof value === 'number' ? value.toLocaleString('en-IN') : '—'
}

export function eventDate(event: EventRecord): string {
  return formatDate(event.filedIso)
}

export function eventDetails(event: EventRecord): string {
  const raw = event.raw
  switch (event.form) {
    case 'Incorporation': {
      const directors = Array.isArray(raw.directors) ? raw.directors.join(', ') : 'Not listed'
      return `Directors: ${directors} · Capital: ${typeof raw.capital_inr === 'number' ? formatInr(raw.capital_inr, 'rupee') : '—'}`
    }
    case 'Annual return':
      return `Shareholders: ${count(raw.shareholders)}`
    case 'Share allotment':
      return `${count(raw.shares)} shares · ${typeof raw.raised_inr === 'number' ? formatInr(raw.raised_inr) : '—'} raised`
    case 'Loan registered':
    case 'Loan repaid':
      return `${typeof raw.lender === 'string' ? raw.lender : 'Lender not listed'} · ${typeof raw.amount_inr === 'number' ? formatInr(raw.amount_inr) : '—'}`
    case 'Director joined':
    case 'Director left':
      return typeof raw.name === 'string' ? raw.name : 'Director not listed'
    default: {
      const ignored = new Set(['id', 'form', 'filed', 'financial_year'])
      return Object.entries(raw)
        .filter(([key, value]) => !ignored.has(key) && (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'))
        .map(([key, value]) => `${key.replaceAll('_', ' ')}: ${String(value)}`)
        .join(' · ') || 'No additional fields'
    }
  }
}
