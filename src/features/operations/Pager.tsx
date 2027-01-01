import * as React from "react"
import { AdminButton } from "@/components/shared/AdminButton"

/** One page of a long list. Goes back to page 1 when `resetKey` (search, filter, sort) changes. */
export function usePaged<L extends any[]>(items: L, resetKey: string, pageSize = 10) {
  const [state, setState] = React.useState({ key: resetKey, page: 1 })
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize))
  const page = Math.min(state.key === resetKey ? state.page : 1, pageCount)
  const setPage = (next: number) => {
    setState({ key: resetKey, page: next })
    // the shell scrolls its own container, so bring the top of the list into view
    document.querySelector("main")?.scrollTo({ top: 0 })
    window.scrollTo({ top: 0 })
  }

  return { rows: items.slice((page - 1) * pageSize, page * pageSize) as L, page, pageCount, pageSize, total: items.length, setPage }
}

export function Pager(props: Omit<ReturnType<typeof usePaged>, "rows">) {
  const { page, pageCount, pageSize, total, setPage } = props
  if (pageCount < 2) return null

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-brand-muted">
        {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, total)} of {total}
      </p>
      <div className="flex gap-2">
        <AdminButton type="button" variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
          Previous
        </AdminButton>
        <AdminButton type="button" variant="outline" size="sm" disabled={page === pageCount} onClick={() => setPage(page + 1)}>
          Next
        </AdminButton>
      </div>
    </nav>
  )
}
