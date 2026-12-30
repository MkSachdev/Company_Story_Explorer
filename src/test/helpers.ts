import sample from '../data/filings.json'
import { canonicalize } from '../lib/canonical'
import { ingestDataset } from '../lib/ingest'
import type { CanonicalResult } from '../types'

export function sampleCanonical(): CanonicalResult {
  const result = ingestDataset(sample)
  if (!result.ok) throw new Error(`Sample fixture failed validation: ${result.errors.join(' ')}`)
  return canonicalize(result.document)
}
