/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { useNavigate } from "react-router-dom"
import { ChevronLeft, Download, Table as TableIcon } from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { SectionHeader, InlineLoader } from "@/components/shared/Layout"
import { AdminButton } from "@/components/shared/AdminButton"
import { paymentRepository, TaxSummary } from "@/core/network/payment-repository"
import { cn } from "@/lib/utils"
import { downloadCsv, EmptyState, money } from "@/features/billing/shared"

export default function TaxReport() {
  const navigate = useNavigate()
  const [taxData, setTaxData] = React.useState<TaxSummary | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)

  const load = React.useCallback(async () => {
    setIsLoading(true)
    try {
      setTaxData(await paymentRepository.getTaxSummary("all"))
    } catch (error) {
      console.error(error)
      setTaxData(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void load()
  }, [load])

  if (isLoading) return <InlineLoader className="h-screen" />

  const exportSummary = () =>
    taxData &&
    downloadCsv("gst-summary-all-invoices.csv", [
      ["Measure", "Amount"],
      ["Total output GST", taxData.totalGst],
      ["GST on services and labour", taxData.laborGst],
      ["GST on parts", taxData.partsGst],
      ...taxData.hsnBreakdown.map((item) => [`HSN/SAC ${item.code}`, item.tax]),
    ])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <button aria-label="Back" onClick={() => navigate(-1)} className="p-2 hover:bg-brand-navy/5 rounded-xl transition-colors">
            <ChevronLeft size={20} className="text-brand-navy" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-brand-navy">Tax Liability Report</h1>
            <p className="text-sm text-brand-muted">GST on all invoices to date</p>
          </div>
        </div>
        <AdminButton variant="outline" icon={<Download size={18} />} disabled={!taxData} onClick={exportSummary}>
          Export summary
        </AdminButton>
      </div>

      {!taxData ? (
        <AdminCard className="p-6">
          <EmptyState message="The tax report could not be loaded." actionLabel="Retry" onAction={() => void load()} />
        </AdminCard>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <TaxMetricCard label="Total Output GST" value={money(taxData.totalGst)} color="navy" />
            <TaxMetricCard label="GST on services and labour" value={money(taxData.laborGst)} color="gold" />
            <TaxMetricCard label="GST on parts" value={money(taxData.partsGst)} color="muted" />
          </div>

          <AdminCard className="p-6">
            <SectionHeader title="HSN/SAC Code Breakdown" icon={<TableIcon size={18} />} />
            {taxData.hsnBreakdown.length === 0 ? (
              <EmptyState message="No code breakdown: invoices do not record HSN/SAC codes yet." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left border-b border-border text-[10px] font-bold text-brand-muted uppercase tracking-widest">
                      <th className="pb-4">HSN/SAC Code</th>
                      <th className="pb-4">Description</th>
                      <th className="pb-4 text-right">Taxable Amount</th>
                      <th className="pb-4 text-right">GST Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {taxData.hsnBreakdown.map((item) => (
                      <tr key={item.code}>
                        <td className="py-4 text-sm font-bold text-brand-navy">{item.code}</td>
                        <td className="py-4 text-xs text-brand-muted">{item.description}</td>
                        <td className="py-4 text-sm text-right text-brand-navy">{money(item.amount)}</td>
                        <td className="py-4 text-sm text-right font-bold text-brand-navy">{money(item.tax)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AdminCard>
        </>
      )}
    </div>
  )
}

function TaxMetricCard({ label, value, color }: { label: string; value: string; color: "navy" | "gold" | "muted" }) {
  const colors = {
    navy: "bg-brand-navy text-white",
    gold: "bg-brand-gold text-brand-navy",
    muted: "bg-white border border-border text-brand-navy",
  }
  return (
    <AdminCard className={cn("p-6", colors[color])}>
      <p className="text-[10px] font-bold uppercase tracking-widest opacity-60 mb-1">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </AdminCard>
  )
}
