import { describe, expect, it } from 'vitest'
import sample from '../data/filings.json'
import { ingestDataset, MAX_FILINGS } from './ingest'
import { parseFiledDate } from './dates'

describe('ingestDataset', () => {
  it('accepts the supplied sample and preserves every source row', () => {
    const result = ingestDataset(sample)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.document.company).toBe('Tarangini Packaging Private Limited')
      expect(result.document.filings).toHaveLength(19)
      expect(result.document.filings.find((filing) => filing.id === 'S1081' && filing.dateFormat === 'dd/mm/yyyy')?.filedIso).toBe('2019-10-29')
    }
  })

  it('accepts an empty filings array as a valid empty dataset', () => {
    expect(ingestDataset({ company: 'Example', filings: [] })).toMatchObject({ ok: true })
  })

  it('returns useful errors for wrong roots and malformed Accounts rows', () => {
    expect(ingestDataset(null).ok).toBe(false)
    const result = ingestDataset({ company: 'Example', filings: [{ id: 'A1', form: 'Accounts', filed: '2024-10-30', financial_year: '2023-24', unit: 'lakhs' }] })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.join(' ')).toMatch(/revenue.*profit/)
  })

  it('preserves the original input object for the raw-row ledger', () => {
    const original = { id: 'E1', form: 'Other', filed: '2024-01-01' }
    const result = ingestDataset({ company: 'Example', filings: [original] })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.document.filings[0].financial_year).toBeNull()
      expect(result.document.filings[0].rawSource).toEqual(original)
      expect('financial_year' in result.document.filings[0].rawSource).toBe(false)
    }
  })

  it('rejects ambiguous and impossible dates', () => {
    expect(parseFiledDate('03/04/2020').ok).toBe(false)
    expect(parseFiledDate('2021-02-29').ok).toBe(false)
    expect(parseFiledDate('29/10/2019')).toMatchObject({ ok: true, iso: '2019-10-29', format: 'dd/mm/yyyy' })
  })

  it('rejects datasets above the explicit row limit', () => {
    const filing = { id: 'A1', form: 'Other', filed: '2024-01-01', financial_year: null }
    const result = ingestDataset({ company: 'Example', filings: Array.from({ length: MAX_FILINGS + 1 }, () => filing) })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors[0]).toMatch(/limit/)
  })
})
