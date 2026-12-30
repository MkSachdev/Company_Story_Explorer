export type Unit = 'rupees' | 'lakhs' | 'crores'

export interface RawFiling {
  id: string
  form: string
  filed: string
  financial_year: string | null
  [key: string]: unknown
}

export interface FilingsDocument {
  company: string
  note?: string
  filings: RawFiling[]
}

export interface ValidatedFiling extends RawFiling {
  sourceIndex: number
  filedIso: string
  dateFormat: 'iso' | 'dd/mm/yyyy'
  /** The original input object, before any normalization, for the raw-row ledger. */
  rawSource: RawFiling
}

export interface ValidatedDocument {
  company: string
  note?: string
  filings: ValidatedFiling[]
}

export type AccountStatus = 'ok' | 'duplicate' | 'superseded' | 'revised' | 'conflict'

export interface AccountRecord {
  sourceIndex: number
  id: string
  fy: string
  fyStart: number
  filed: string
  filedIso: string
  unit: Unit
  revenueInr: number
  profitInr: number
  note?: string
  raw: ValidatedFiling
  status: AccountStatus
  authoritative: boolean
  duplicateOfSourceIndex?: number
}

export interface EventRecord {
  sourceIndex: number
  id: string
  form: string
  filed: string
  filedIso: string
  raw: ValidatedFiling
}

export interface AuditEvent {
  type: 'unit_normalized' | 'date_normalized' | 'duplicate_removed' | 'revision_applied' | 'sorted_chronologically' | 'conflicting_duplicate'
  message: string
  filingIds: string[]
  sourceIndexes: number[]
}

export interface RowStatus {
  sourceIndex: number
  status: AccountStatus
  authoritative: boolean
}

export interface CanonicalResult {
  document: ValidatedDocument
  normalizedAccounts: AccountRecord[]
  accounts: AccountRecord[]
  authoritativeAccounts: AccountRecord[]
  events: EventRecord[]
  auditTrail: AuditEvent[]
  rowStatuses: RowStatus[]
}

export type IngestResult =
  | { ok: true; document: ValidatedDocument }
  | { ok: false; errors: string[] }
