/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { toast } from "sonner"
import { Download, Search } from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { InlineLoader } from "@/components/shared/Layout"
import { AdminButton } from "@/components/shared/AdminButton"
import { apiClient } from "@/core/network/api-client"
import { Receipt, paymentRepository } from "@/core/network/payment-repository"
import { EmptyState, money, Pager, paymentMethodLabel, usePaged } from "@/features/billing/shared"

export default function ReceiptManagementScreen() {
  const [receipts, setReceipts] = React.useState<Receipt[]>([])
  const [methods, setMethods] = React.useState<Record<string, string>>({})
  const [searchQuery, setSearchQuery] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(true)

  React.useEffect(() => {
    const loadReceipts = async () => {
      try {
        const [data, payments] = await Promise.all([
          paymentRepository.getReceipts(),
          // The method is recorded on the payment, not on the receipt.
          paymentRepository.getPayments({}).catch(() => []),
        ])
        setReceipts([...data].sort((a, b) => b.generatedAt.localeCompare(a.generatedAt)))
        setMethods(Object.fromEntries(payments.map((payment) => [payment.id, payment.method])))
      } catch (error) {
        console.error(error)
        toast.error("Unable to load receipts")
      } finally {
        setIsLoading(false)
      }
    }

    void loadReceipts()
  }, [])

  const query = searchQuery.trim().toLowerCase()
  const filtered = receipts.filter((receipt) =>
    !query || [receipt.receiptNumber, receipt.invoiceNumber, receipt.customerName].some((value) => value.toLowerCase().includes(query)),
  )
  const paged = usePaged<Receipt>(filtered)

  // The server returns the latest receipt PDF of an invoice, so the button shows on that receipt only.
  const latestByInvoice = new Set<string>()
  const seenInvoices = new Set<string>()
  receipts.forEach((receipt) => {
    if (!seenInvoices.has(receipt.invoiceId)) {
      seenInvoices.add(receipt.invoiceId)
      latestByInvoice.add(receipt.id)
    }
  })

  const downloadPdf = async (receipt: Receipt) => {
    try {
      const response = await apiClient.get<Blob>(`/api/payments/receipt/${receipt.invoiceId}/pdf`, { responseType: "blob" as const })
      const url = URL.createObjectURL(response.data)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `receipt-${receipt.receiptNumber}.pdf`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch (error) {
      console.error(error)
      toast.error("Unable to download the receipt PDF")
    }
  }

  if (isLoading) {
    return <InlineLoader className="h-screen" />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Receipts</h1>
        <p className="text-sm text-brand-muted">Newest first</p>
      </div>

      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-muted" />
        <input
          type="text"
          value={searchQuery}
          onChange={(event) => {
            setSearchQuery(event.target.value)
            paged.setPage(1)
          }}
          aria-label="Search receipts"
          placeholder="Search by receipt, invoice or customer..."
          className="w-full rounded-2xl border border-border bg-white py-3 pl-12 pr-4 text-sm outline-none focus:ring-2 focus:ring-brand-gold"
        />
      </div>

      <AdminCard className="p-4">
        {filtered.length === 0 ? (
          <EmptyState message={receipts.length === 0 ? "No receipts yet." : "No receipt matches this search."} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border text-left text-[10px] font-bold uppercase tracking-widest text-brand-muted">
                    <th className="p-3">Receipt</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Method</th>
                    <th className="p-3 text-right">Amount</th>
                    <th className="p-3" aria-label="Download" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paged.pageItems.map((receipt) => (
                    <tr key={receipt.id}>
                      <td className="p-3">
                        <p className="text-sm font-bold text-brand-navy">{receipt.receiptNumber}</p>
                        <p className="text-xs text-brand-muted">
                          {receipt.invoiceNumber} • {receipt.customerName}
                        </p>
                      </td>
                      <td className="whitespace-nowrap p-3 text-xs text-brand-navy">{new Date(receipt.generatedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</td>
                      <td className="p-3 text-xs text-brand-navy">{methods[receipt.paymentId] ? paymentMethodLabel(methods[receipt.paymentId]) : "-"}</td>
                      <td className="whitespace-nowrap p-3 text-right text-sm font-bold text-brand-navy">{money(receipt.amount)}</td>
                      <td className="p-3 text-right">
                        {latestByInvoice.has(receipt.id) && (
                          <AdminButton variant="outline" size="sm" aria-label={`Download receipt ${receipt.receiptNumber}`} icon={<Download size={14} />} onClick={() => void downloadPdf(receipt)}>
                            PDF
                          </AdminButton>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...paged} noun="receipt" />
          </>
        )}
      </AdminCard>
    </div>
  )
}
