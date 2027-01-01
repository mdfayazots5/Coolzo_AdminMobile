/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn } from "@/lib/utils"

/** Full rupees with Indian grouping. Paise show only when there are any, always as two digits. */
export function money(amount: number | null | undefined): string {
  const value = Math.round((Number(amount) || 0) * 100) / 100
  const digits = Number.isInteger(value) ? 0 : 2
  const text = Math.abs(value).toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return `${value < 0 ? "-" : ""}₹${text}`
}

const METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  cod: "Cash",
  online: "Online",
  upi: "Online",
  card: "Online",
  bank_transfer: "Bank transfer",
  cheque: "Cheque",
  corporate_credit: "Corporate credit",
}

/** One name per payment method on every screen. */
export const paymentMethodLabel = (method: string) => METHOD_LABELS[method] ?? method.replace(/_/g, " ")

/** Test and system accounts must not show as people. */
export const actorName = (name?: string | null) => (!name || /^seed/i.test(name) || /^system$/i.test(name) ? "System" : name)

/** The mark on a field that must be filled in. */
export const Req = () => <span aria-hidden="true" className="text-status-emergency"> *</span>

/** One plain sentence for a list or panel with nothing in it. */
export function EmptyState({
  message,
  actionLabel,
  onAction,
  className,
}: {
  message: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border p-6 text-center", className)}>
      <p className="text-sm text-brand-muted">{message}</p>
      {actionLabel && onAction && (
        <AdminButton variant="outline" size="sm" onClick={onAction}>
          {actionLabel}
        </AdminButton>
      )}
    </div>
  )
}

/** Client-side paging for lists the server returns whole. */
export function usePaged<T>(items: T[], pageSize = 10) {
  const [page, setPage] = React.useState(1)
  const pageCount = Math.max(Math.ceil(items.length / pageSize), 1)
  const current = Math.min(page, pageCount)

  return {
    pageItems: items.slice((current - 1) * pageSize, current * pageSize),
    page: current,
    pageCount,
    total: items.length,
    setPage,
  }
}

export function Pager({ page, pageCount, total, noun, setPage }: { page: number; pageCount: number; total: number; noun: string; setPage: (page: number) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-2 py-2">
      <p className="text-xs text-brand-muted">
        {total} {noun}
        {total === 1 ? "" : "s"}
      </p>
      {pageCount > 1 && (
        <div className="flex items-center gap-2">
          <AdminButton variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </AdminButton>
          <span className="text-xs text-brand-muted">
            Page {page} of {pageCount}
          </span>
          <AdminButton variant="outline" size="sm" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>
            Next
          </AdminButton>
        </div>
      )}
    </div>
  )
}

export function downloadCsv(fileName: string, rows: (string | number)[][]) {
  const text = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell)
          // Stops a spreadsheet from running a cell that starts like a formula.
          const safe = typeof cell === "string" && /^[=+\-@]/.test(value) ? `'${value}` : value
          return `"${safe.replace(/"/g, '""')}"`
        })
        .join(","),
    )
    .join("\n")
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }))
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
