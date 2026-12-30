import { useEffect, useMemo, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'

export interface PaginationResult<T> {
  items: T[]
  page: number
  pageCount: number
  offset: number
  setPage: Dispatch<SetStateAction<number>>
}

export function usePagination<T>(source: T[], pageSize: number): PaginationResult<T> {
  const [page, setPage] = useState(0)
  useEffect(() => setPage(0), [source])

  const pageCount = Math.max(1, Math.ceil(source.length / pageSize))
  const safePage = Math.max(0, Math.min(page, pageCount - 1))
  const offset = safePage * pageSize
  const items = useMemo(() => source.slice(offset, offset + pageSize), [source, offset, pageSize])

  return { items, page: safePage, pageCount, offset, setPage }
}
