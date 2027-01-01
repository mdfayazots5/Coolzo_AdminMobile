/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { AdminCard } from "@/components/shared/Cards"
import { InlineLoader } from "@/components/shared/Layout"
import { TrendingUp, Users, ShieldCheck, Download, Play, Search } from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { toast } from "sonner"
import { cn, formatDateTime } from "@/lib/utils"
import { governanceRepository, ReportDefinition, ReportResult } from "@/core/network/governance-repository"

const CATEGORIES: Record<ReportDefinition["category"], { title: string; icon: React.ReactNode }> = {
  operations: { title: "Operations", icon: <ShieldCheck size={18} /> },
  finance: { title: "Money", icon: <TrendingUp size={18} /> },
  customer_inventory: { title: "Customers and stock", icon: <Users size={18} /> },
}

const DESCRIPTIONS: Record<string, string> = {
  "daily-job-sheet": "The jobs planned for the day, by technician.",
  "technician-performance": "Work done by each technician.",
  "sla-compliance": "How many jobs were answered and finished on time.",
  "customer-retention": "How many customers come back to book again.",
  "amc-performance": "Annual maintenance contracts, their visits and renewals.",
  "parts-consumption": "Which spare parts were used, and how many.",
  "financial-summary": "Money billed, collected and still due.",
  "warranty-revisit": "Free return visits made under warranty.",
}

const columnName = (key: string) => {
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

// A leading =, +, - or @ would be run as a formula by a spreadsheet.
const csvCell = (value: unknown) => {
  const text = String(value ?? "")
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`
}

const downloadCsv = (name: string, rows: Array<Record<string, unknown>>) => {
  const keys = Object.keys(rows[0])
  const lines = [keys.map((key) => csvCell(columnName(key))), ...rows.map((row) => keys.map((key) => csvCell(row[key])))]
  const url = URL.createObjectURL(new Blob(["\ufeff" + lines.map((line) => line.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = url
  link.download = `${name}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export default function ReportsHub() {
  const [definitions, setDefinitions] = React.useState<ReportDefinition[]>([])
  const [selectedId, setSelectedId] = React.useState("")
  const [result, setResult] = React.useState<ReportResult | null>(null)
  const [message, setMessage] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(true)
  const [isRunning, setIsRunning] = React.useState(false)
  const [jobDate, setJobDate] = React.useState("")
  const [searchQuery, setSearchQuery] = React.useState("")

  React.useEffect(() => {
    governanceRepository
      .getReportDefinitions()
      .then(setDefinitions)
      .catch(() => toast.error("Unable to load reports"))
      .finally(() => setIsLoading(false))
  }, [])

  const run = async (report: ReportDefinition) => {
    setSelectedId(report.id)
    setResult(null)
    setMessage("")
    setIsRunning(true)
    try {
      setResult(await governanceRepository.runReport(report.reportType, reportParams(report)))
    } catch (error) {
      console.error(error)
      setMessage("This report could not be opened. It may not be available yet.")
    } finally {
      setIsRunning(false)
    }
  }

  const reportParams = (report: ReportDefinition) => (report.id === "daily-job-sheet" && jobDate ? { date: jobDate } : undefined)

  // The file is made in the browser from the same rows the screen shows.
  const exportReport = async (report: ReportDefinition) => {
    setSelectedId(report.id)
    setResult(null)
    setMessage("")
    try {
      const { rows } = await governanceRepository.runReport(report.reportType, reportParams(report))
      if (rows.length === 0) {
        setMessage("Nothing to export for this report.")
        return
      }
      downloadCsv(report.id, rows)
      toast.success("File downloaded")
    } catch (error) {
      console.error(error)
      setMessage("This report could not be exported. Try again.")
    }
  }

  if (isLoading) return <InlineLoader className="h-screen" />

  const query = searchQuery.toLowerCase()
  const matching = definitions.filter((report) => `${report.name} ${DESCRIPTIONS[report.id] ?? report.description}`.toLowerCase().includes(query))

  const output = (
    <div className="border-t border-border pt-3" aria-live="polite">
      {isRunning ? (
        <InlineLoader />
      ) : message ? (
        <p className="text-sm text-brand-navy">{message}</p>
      ) : result ? (
        <div className="space-y-2">
          <p className="text-xs text-brand-muted">Made on {formatDateTime(result.generatedAt)}</p>
          {result.rows.length === 0 ? (
            <p className="text-sm text-brand-muted">Nothing to show for this report.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full">
                <thead>
                  <tr className="bg-brand-navy/[0.03]">
                    {Object.keys(result.rows[0]).map((key) => (
                      <th key={key} className="px-3 py-2 text-left text-xs font-bold text-brand-navy">{columnName(key)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, index) => (
                    <tr key={index} className="border-t border-border">
                      {Object.entries(row).map(([key, value]) => (
                        <td key={key} className="px-3 py-2 text-sm text-brand-navy">{String(value)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </div>
  )

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Reports</h1>
        <p className="text-sm text-brand-muted">Pick a report and press Run. The result appears under it.</p>
      </div>

      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
        <input
          type="search"
          aria-label="Search reports"
          placeholder="Search reports"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-11 w-full rounded-[8px] border border-border bg-white pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-gold"
        />
      </div>

      {(Object.keys(CATEGORIES) as ReportDefinition["category"][]).map((category) => {
        const reports = matching.filter((report) => report.category === category)
        if (reports.length === 0) return null
        return (
          <section key={category} className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-brand-navy">
              {CATEGORIES[category].icon}
              {CATEGORIES[category].title}
            </h2>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {reports.map((report) => (
                <AdminCard key={report.id} className={cn("space-y-3 p-4", selectedId === report.id && "border-brand-gold lg:col-span-2")}>
                  <div>
                    <h3 className="font-bold text-brand-navy">{report.name}</h3>
                    <p className="text-sm text-brand-muted">{DESCRIPTIONS[report.id] ?? report.description}</p>
                  </div>
                  {report.id === "daily-job-sheet" && (
                    <label className="block text-xs font-semibold text-brand-muted">
                      Day (today if left empty)
                      <input
                        type="date"
                        value={jobDate}
                        onChange={(event) => setJobDate(event.target.value)}
                        className="mt-1 block h-11 rounded-[8px] border border-border bg-white px-3 text-sm text-brand-navy outline-none focus:ring-2 focus:ring-brand-gold"
                      />
                    </label>
                  )}
                  <div className="flex gap-2">
                    <AdminButton size="lg" className="px-5" icon={<Play size={16} />} onClick={() => void run(report)}>Run</AdminButton>
                    <AdminButton size="lg" className="px-5" variant="outline" icon={<Download size={16} />} onClick={() => void exportReport(report)}>Export</AdminButton>
                  </div>
                  {selectedId === report.id && (isRunning || message || result) && output}
                </AdminCard>
              ))}
            </div>
          </section>
        )
      })}
      {matching.length === 0 && <p className="text-sm text-brand-muted">No report matches your search.</p>}

      <p className="text-sm text-brand-muted">Sending reports by email on a schedule is not available yet.</p>
    </div>
  )
}
