interface PaginationControlsProps {
  page: number
  pageCount: number
  onPageChange: (page: number) => void
  label: string
  summary?: string
}

export function PaginationControls({ page, pageCount, onPageChange, label, summary }: PaginationControlsProps) {
  if (pageCount <= 1) return null
  return (
    <div className="pagination-controls" role="group" aria-label={label}>
      <button type="button" className="button secondary" disabled={page === 0} onClick={() => onPageChange(page - 1)}>Previous</button>
      <span>Page {page + 1} of {pageCount}{summary ? ` · ${summary}` : ''}</span>
      <button type="button" className="button secondary" disabled={page >= pageCount - 1} onClick={() => onPageChange(page + 1)}>Next</button>
    </div>
  )
}
