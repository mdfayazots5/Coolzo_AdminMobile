/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Clock,
  Download,
  MessageSquare,
  User,
} from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { SectionHeader, InlineLoader } from "@/components/shared/Layout"
import { AdminButton } from "@/components/shared/AdminButton"
import { AccountsReceivableDashboard, invoiceRepository } from "@/core/network/invoice-repository"
import { getApiErrorMessage } from "@/core/network/api-error"
import { cn, formatDate } from "@/lib/utils"
import { EmptyState, money } from "@/features/billing/shared"

export default function ARDashboard() {
  const navigate = useNavigate()
  const [dashboard, setDashboard] = React.useState<AccountsReceivableDashboard | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [errorMessage, setErrorMessage] = React.useState("")

  const loadDashboard = React.useCallback(async () => {
    setIsLoading(true)
    setErrorMessage("")

    try {
      const data = await invoiceRepository.getAccountsReceivableDashboard()
      setDashboard(data)
    } catch (error) {
      console.error(error)
      setDashboard(null)
      const message = getApiErrorMessage(error, "Unable to load receivables dashboard")
      setErrorMessage(message)
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const handleExportAgingReport = React.useCallback(() => {
    if (!dashboard) {
      return
    }

    const rows = [
      ["bucket", "count", "amount"],
      ...dashboard.aging.map((bucket) => [bucket.label, String(bucket.count), String(bucket.amount)]),
    ]
      .map((row) => row.join(","))
      .join("\n")

    const blob = new Blob([rows], { type: "text/csv;charset=utf-8" })
    const objectUrl = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = objectUrl
    anchor.download = `accounts-receivable-aging-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(objectUrl)
    toast.success("Aging report download started")
  }, [dashboard])

  React.useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  if (isLoading) {
    return <InlineLoader className="h-screen" />
  }

  if (!dashboard) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Accounts Receivable</h1>
          <p className="text-sm text-brand-muted">Money customers still owe, by how late it is</p>
        </div>

        <AdminCard className="p-8 space-y-4 border-destructive/20 bg-destructive/5">
          <div>
            <h2 className="text-lg font-bold text-brand-navy">Could not load receivables dashboard</h2>
            <p className="text-sm text-brand-muted">{errorMessage || "Unable to load receivables dashboard"}</p>
          </div>
          <div className="flex gap-3">
            <AdminButton onClick={() => void loadDashboard()}>Retry</AdminButton>
            <AdminButton variant="secondary" onClick={() => navigate("/dashboard")}>Back to Dashboard</AdminButton>
          </div>
        </AdminCard>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Accounts Receivable</h1>
          <p className="text-sm text-brand-muted">Money customers still owe, by how late it is</p>
        </div>
        <div className="flex gap-2">
          <AdminButton variant="outline" icon={<Download size={18} />} onClick={handleExportAgingReport}>
            Export Aging Report
          </AdminButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <AdminCard className="p-8 bg-brand-navy text-brand-gold lg:col-span-1">
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">Total Outstanding</p>
          <p className="mt-3 text-4xl font-bold">{money(dashboard.totalOutstanding)}</p>
          <div className="mt-4 flex items-center gap-2 text-xs text-white/70">
            <ArrowUpRight size={14} />
            <span>{dashboard.totalOutstanding > 0 ? "Follow up on the overdue invoices" : "Nothing to collect"}</span>
          </div>
        </AdminCard>

        <AdminCard className="p-8 lg:col-span-3">
          <SectionHeader title="Aging Buckets" icon={<BarChart3 size={18} />} />
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {dashboard.aging.map((bucket) => (
              <div key={bucket.label} className="relative overflow-hidden rounded-2xl bg-brand-navy/5 p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-brand-muted">{bucket.label}</p>
                <p className="mt-2 text-xl font-bold text-brand-navy">{money(bucket.amount)}</p>
                <p className="text-[10px] uppercase tracking-widest text-brand-muted">{bucket.count} invoices</p>
                <div className={cn("absolute bottom-0 left-0 h-1 w-1/2", bucket.color)} />
              </div>
            ))}
          </div>
        </AdminCard>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <AdminCard className="p-8 xl:col-span-2">
          <div className="flex items-center justify-between">
            <SectionHeader title="Overdue Invoice Queue" icon={<AlertCircle size={18} />} />
            <AdminButton variant="outline" size="sm" onClick={() => navigate("/billing/invoices?status=overdue")}>
              View All
            </AdminButton>
          </div>
          <div className="mt-6 space-y-4">
            {dashboard.overdueInvoices.length === 0 && <EmptyState message="No invoices are overdue." />}
            {dashboard.overdueInvoices.map((invoice) => (
              <div key={invoice.id} className="flex flex-col gap-4 rounded-3xl border border-border p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-status-emergency/10 text-status-emergency">
                    <Clock size={22} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-brand-navy">{invoice.customerName}</p>
                    <p className="text-[10px] uppercase tracking-widest text-brand-muted">
                      {invoice.invoiceNumber} • Due {formatDate(invoice.dueDate)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-6 lg:justify-end">
                  <div className="text-right">
                    <p className="text-sm font-bold text-status-emergency">{money(invoice.balanceDue)}</p>
                    <p className="text-[10px] uppercase tracking-widest text-brand-muted">Balance due</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={async () => {
                        await invoiceRepository.sendPaymentReminder(invoice.id)
                        toast.success(`Reminder sent for ${invoice.invoiceNumber}`)
                      }}
                      className="rounded-lg bg-brand-navy/5 p-2 text-brand-navy transition-colors hover:bg-brand-navy/10"
                    >
                      <MessageSquare size={16} />
                    </button>
                    <button
                      onClick={() => navigate(`/billing/invoices/${invoice.id}`)}
                      className="rounded-lg p-2 text-brand-gold transition-transform hover:translate-x-1"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </AdminCard>

        <AdminCard className="p-8">
          <SectionHeader title="Top Outstanding Customers" icon={<User size={18} />} />
          <div className="mt-6 space-y-5">
            {dashboard.topOutstandingCustomers.length === 0 && <EmptyState message="No customer owes money." />}
            {dashboard.topOutstandingCustomers.map((customer) => (
              <div key={customer.customerId} className="rounded-2xl bg-brand-navy/5 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-brand-navy">{customer.customerName}</p>
                    <p className="text-[10px] uppercase tracking-widest text-brand-muted">{customer.customerType}</p>
                  </div>
                  <button
                    onClick={async () => {
                      const invoice = dashboard.overdueInvoices.find((item) => item.customerId === customer.customerId)
                      if (!invoice) {
                        toast.info("No direct overdue invoice found for reminder")
                        return
                      }
                      await invoiceRepository.sendPaymentReminder(invoice.id)
                      toast.success(`Reminder sent to ${customer.customerName}`)
                    }}
                    className="text-[10px] font-bold uppercase tracking-widest text-brand-gold"
                  >
                    Remind
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-sm font-bold text-status-emergency">{money(customer.outstandingAmount)}</span>
                  <span className="text-[10px] uppercase tracking-widest text-brand-muted">{customer.overdueInvoices} overdue</span>
                </div>
              </div>
            ))}
          </div>
        </AdminCard>
      </div>
    </div>
  )
}
