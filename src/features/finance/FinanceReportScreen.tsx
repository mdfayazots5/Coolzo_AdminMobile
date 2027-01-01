/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { useNavigate, useParams } from "react-router-dom"
import { ChevronLeft, Download } from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { InlineLoader } from "@/components/shared/Layout"
import { AdminButton } from "@/components/shared/AdminButton"
import { apiClient } from "@/core/network/api-client"
import { isDemoMode } from "@/core/config/api-config"
import { paymentRepository } from "@/core/network/payment-repository"
import { downloadCsv, EmptyState, money } from "@/features/billing/shared"

const titles: Record<string, string> = {
  revenue: "Revenue Analytics",
  "collection-efficiency": "Collection Efficiency",
  "financial-summary": "Financial Summary",
  "discount-coupon-usage": "Discount & Coupon Usage",
}

const unavailable: Record<string, string> = {
  "financial-summary": "The financial summary is not available yet. Use Revenue Analytics and Accounts Receivable for current figures.",
  "discount-coupon-usage": "Discounts and coupons are not recorded yet, so there is nothing to report.",
}

const periods = [
  { value: "last30", label: "Last 30 days", trendBy: "day" },
  { value: "month", label: "This month", trendBy: "day" },
  { value: "last90", label: "Last 90 days", trendBy: "week" },
  { value: "year", label: "This year", trendBy: "month" },
]

const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`

function periodRange(period: string) {
  const to = new Date()
  const from = new Date(to)
  if (period === "month") from.setDate(1)
  else if (period === "year") from.setMonth(0, 1)
  else from.setDate(from.getDate() - (period === "last90" ? 89 : 29))
  return { dateFrom: isoDate(from), dateTo: isoDate(to) }
}

interface Report {
  columns: [string, string]
  rows: { label: string; value: number }[]
  total: number | null
}

async function loadReport(reportType: string, period: string): Promise<Report> {
  if (reportType === "collection-efficiency") {
    const data = await paymentRepository.getCollectionEfficiency()
    return {
      columns: ["Measure", "Share"],
      rows: data.every((item) => !item.value) ? [] : data.map((item) => ({ label: item.label, value: item.value })),
      total: null,
    }
  }

  const columns: [string, string] = ["Period", "Revenue"]
  if (isDemoMode()) {
    const data = await paymentRepository.getRevenueTrend("monthly")
    return { columns, rows: data.map((item) => ({ label: item.period, value: item.amount })), total: data.reduce((sum, item) => sum + item.amount, 0) }
  }

  const response = await apiClient.get<{ totalRevenue: number; revenueTrends: { periodLabel: string; value: number }[] }>("/api/reports/date-range", {
    params: { ...periodRange(period), trendBy: periods.find((item) => item.value === period)?.trendBy ?? "day" },
  })
  const total = Number(response.data.totalRevenue) || 0
  return {
    columns,
    rows: total === 0 ? [] : response.data.revenueTrends.map((item) => ({ label: item.periodLabel, value: Number(item.value) })),
    total,
  }
}

export default function FinanceReportScreen() {
  const navigate = useNavigate()
  const { reportType = "financial-summary" } = useParams()
  const [period, setPeriod] = React.useState("last30")
  const [report, setReport] = React.useState<Report | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [attempt, setAttempt] = React.useState(0)
  const reason = unavailable[reportType]
  const isRevenue = reportType === "revenue"

  React.useEffect(() => {
    if (reason) return
    let cancelled = false
    setReport(null)
    setFailed(false)
    loadReport(reportType, period)
      .then((data) => !cancelled && setReport(data))
      .catch((error) => {
        console.error(error)
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [reportType, period, reason, attempt])

  const format = (value: number) => (isRevenue ? money(value) : `${value}%`)
  const largest = Math.max(1, ...(report?.rows.map((row) => row.value) ?? []))

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <button aria-label="Back" onClick={() => navigate(-1)} className="rounded-xl p-2 transition-colors hover:bg-brand-navy/5">
            <ChevronLeft size={20} className="text-brand-navy" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-brand-navy">{titles[reportType] ?? "Finance Report"}</h1>
            {!reason && <p className="text-sm text-brand-muted">{isRevenue ? "Invoiced revenue by period" : "Last 30 days"}</p>}
          </div>
        </div>
        {!reason && (
          <div className="flex flex-wrap gap-2">
            {isRevenue && (
              <select
                aria-label="Period"
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
                className="h-10 rounded-[8px] border border-border bg-white px-3 text-sm font-bold text-brand-navy"
              >
                {periods.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            )}
            <AdminButton
              variant="outline"
              icon={<Download size={18} />}
              disabled={!report || report.rows.length === 0}
              onClick={() => report && downloadCsv(`${reportType}.csv`, [report.columns, ...report.rows.map((row) => [row.label, row.value])])}
            >
              Export CSV
            </AdminButton>
          </div>
        )}
      </div>

      {reason ? (
        <AdminCard className="p-6">
          <p className="text-sm text-brand-navy">{reason}</p>
        </AdminCard>
      ) : failed ? (
        <AdminCard className="p-6">
          <EmptyState message="This report could not be loaded." actionLabel="Retry" onAction={() => setAttempt((current) => current + 1)} />
        </AdminCard>
      ) : !report ? (
        <InlineLoader className="h-40" />
      ) : (
        <>
          {report.total !== null && (
            <AdminCard className="p-6">
              <p className="text-[10px] font-bold uppercase tracking-widest text-brand-muted">Total revenue</p>
              <p className="mt-1 text-3xl font-bold text-brand-navy">{money(report.total)}</p>
            </AdminCard>
          )}
          <AdminCard className="p-6">
            {report.rows.length === 0 ? (
              <EmptyState message={isRevenue ? "No revenue in this period." : "Nothing to measure yet."} />
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border text-left text-[10px] font-bold uppercase tracking-widest text-brand-muted">
                    <th className="pb-3">{report.columns[0]}</th>
                    <th className="hidden w-1/2 pb-3 sm:table-cell" aria-hidden="true" />
                    <th className="pb-3 text-right">{report.columns[1]}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {report.rows.map((row) => (
                    <tr key={row.label}>
                      <td className="py-3 pr-3 text-sm font-bold text-brand-navy">{row.label}</td>
                      <td className="hidden py-3 pr-3 sm:table-cell">
                        <div className="h-2 rounded-full bg-brand-gold" style={{ width: `${Math.min(100, Math.max(0, (row.value / (isRevenue ? largest : 100)) * 100))}%` }} />
                      </td>
                      <td className="py-3 text-right text-sm text-brand-navy">{format(row.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </AdminCard>
        </>
      )}
    </div>
  )
}
