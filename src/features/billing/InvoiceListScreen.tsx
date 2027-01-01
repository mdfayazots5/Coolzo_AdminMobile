/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { motion } from "motion/react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { toast } from "sonner"
import {
  Building2,
  Calendar,
  ChevronRight,
  Download,
  FileText,
  MessageSquare,
  Plus,
  Search,
  User,
} from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { InlineLoader } from "@/components/shared/Layout"
import { AdminButton } from "@/components/shared/AdminButton"
import {
  AccountsReceivableDashboard,
  Invoice,
  InvoiceStatus,
  invoiceRepository,
} from "@/core/network/invoice-repository"
import { getApiErrorMessage } from "@/core/network/api-error"
import { cn, formatDate } from "@/lib/utils"
import { EmptyState, money, Pager, usePaged } from "@/features/billing/shared"

export default function InvoiceListScreen() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [dashboard, setDashboard] = React.useState<AccountsReceivableDashboard | null>(null)
  const [invoices, setInvoices] = React.useState<Invoice[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [errorMessage, setErrorMessage] = React.useState("")
  const [filter, setFilter] = React.useState<InvoiceStatus | "all">(() => parseInvoiceFilter(searchParams.get("status")))
  const [searchQuery, setSearchQuery] = React.useState(() => searchParams.get("search") ?? "")

  React.useEffect(() => {
    const nextFilter = parseInvoiceFilter(searchParams.get("status"))
    const nextSearch = searchParams.get("search") ?? ""

    setFilter((current) => current === nextFilter ? current : nextFilter)
    setSearchQuery((current) => current === nextSearch ? current : nextSearch)
  }, [searchParams])

  const loadData = React.useCallback(async () => {
    setIsLoading(true)
    setErrorMessage("")
    try {
      const [invoiceData, arDashboard] = await Promise.all([
        invoiceRepository.getInvoices({ status: filter }),
        invoiceRepository.getAccountsReceivableDashboard(),
      ])
      const overdueLookup = new Map(arDashboard.overdueInvoices.map((invoice) => [invoice.id, invoice]))
      setInvoices(
        invoiceData.map((invoice) => {
          const overdueInvoice = overdueLookup.get(invoice.id)
          if (!overdueInvoice) {
            return invoice
          }

          return {
            ...invoice,
            status: "overdue",
            dueDate: overdueInvoice.dueDate,
            balanceDue: overdueInvoice.balanceDue,
          }
        }),
      )
      setDashboard(arDashboard)
    } catch (error) {
      setInvoices([])
      setDashboard(null)
      const message = getApiErrorMessage(error, "Unable to load invoices")
      setErrorMessage(message)
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }, [filter, searchQuery])

  React.useEffect(() => {
    void loadData()
  }, [loadData])

  const handleBulkExport = async (format: "csv" | "pdf") => {
    try {
      await invoiceRepository.bulkExportInvoices({ format })
      toast.success(`Invoice ${format.toUpperCase()} export prepared`)
    } catch (error) {
      toast.error("Bulk export failed")
    }
  }

  const handleCreateCorporateInvoice = async () => {
    try {
      const invoice = await invoiceRepository.createCorporateInvoice("corporate-account")
      toast.success("Corporate invoice generated")
      navigate(`/billing/invoices/${invoice.id}`)
    } catch (error) {
      toast.error("Unable to generate corporate invoice")
    }
  }

  const handleCreateProforma = async () => {
    try {
      const invoice = await invoiceRepository.createProformaInvoice("proforma-customer")
      toast.success("Proforma invoice generated")
      navigate(`/billing/invoices/${invoice.id}`)
    } catch (error) {
      toast.error("Unable to generate proforma invoice")
    }
  }

  const filteredInvoices = invoices
    .filter((invoice) => {
      const matchesFilter = filter === "all" || invoice.status === filter
      const normalizedQuery = searchQuery.trim().toLowerCase()
      if (!normalizedQuery) {
        return matchesFilter
      }

      return matchesFilter && (
        invoice.invoiceNumber.toLowerCase().includes(normalizedQuery) ||
        invoice.customerName.toLowerCase().includes(normalizedQuery) ||
        invoice.srNumber.toLowerCase().includes(normalizedQuery)
      )
    })
    .sort((left, right) => new Date(right.issueDate).getTime() - new Date(left.issueDate).getTime())

  const paged = usePaged<Invoice>(filteredInvoices, 10)

  if (isLoading) {
    return <InlineLoader className="h-screen" />
  }

  if (!dashboard) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Invoices & Billing</h1>
          <p className="text-sm text-brand-muted">Invoices raised and what is still unpaid</p>
        </div>

        <AdminCard className="p-8 space-y-4 border-destructive/20 bg-destructive/5">
          <div>
            <h2 className="text-lg font-bold text-brand-navy">Could not load invoices</h2>
            <p className="text-sm text-brand-muted">{errorMessage || "Unable to load invoices"}</p>
          </div>
          <div className="flex gap-3">
            <AdminButton onClick={() => void loadData()}>Retry</AdminButton>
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
          <h1 className="text-2xl font-bold text-brand-navy">Invoices & Billing</h1>
          <p className="text-sm text-brand-muted">Invoices raised and what is still unpaid</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <AdminButton variant="outline" onClick={() => navigate("/billing/dashboard")}>
            Money still owed
          </AdminButton>
          <AdminButton variant="outline" icon={<Download size={18} />} onClick={() => handleBulkExport("csv")}>
            Export CSV
          </AdminButton>
          <AdminButton variant="outline" icon={<Building2 size={18} />} onClick={handleCreateCorporateInvoice}>
            Corporate Invoice
          </AdminButton>
          <AdminButton variant="outline" icon={<FileText size={18} />} onClick={handleCreateProforma}>
            Proforma Invoice
          </AdminButton>
          <AdminButton icon={<Plus size={18} />} onClick={() => navigate("/billing/new")}>
            Create Manual Invoice
          </AdminButton>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-muted" />
          <input
            type="text"
            placeholder="Search by invoice, customer, or SR number..."
            value={searchQuery}
            onChange={(event) => {
              const nextSearch = event.target.value
              setSearchQuery(nextSearch)
              paged.setPage(1)
              setSearchParams(buildInvoiceSearchParams(filter, nextSearch), { replace: true })
            }}
            className="w-full rounded-2xl border border-border bg-white py-3 pl-12 pr-4 text-sm outline-none transition-all focus:ring-2 focus:ring-brand-gold"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <FilterButton active={filter === "all"} onClick={() => handleFilterChange("all", searchQuery, setFilter, setSearchParams)} label="All" />
          <FilterButton active={filter === "unpaid"} onClick={() => handleFilterChange("unpaid", searchQuery, setFilter, setSearchParams)} label="Unpaid" />
          <FilterButton active={filter === "paid"} onClick={() => handleFilterChange("paid", searchQuery, setFilter, setSearchParams)} label="Paid" />
          <FilterButton active={filter === "overdue"} onClick={() => handleFilterChange("overdue", searchQuery, setFilter, setSearchParams)} label="Overdue" />
        </div>
      </div>

      <AdminCard className="overflow-hidden">
          {filteredInvoices.length === 0 && <EmptyState className="m-4" message={invoices.length === 0 ? "No invoices in this view." : "No invoice matches this search."} />}
          <div className={cn("overflow-x-auto", filteredInvoices.length === 0 && "hidden")}>
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-brand-navy/[0.02] text-left">
                  <th className="p-6 text-[10px] font-bold uppercase tracking-widest text-brand-muted">Invoice</th>
                  <th className="p-6 text-[10px] font-bold uppercase tracking-widest text-brand-muted">Customer</th>
                  <th className="p-6 text-[10px] font-bold uppercase tracking-widest text-brand-muted">Amount</th>
                  <th className="p-6 text-[10px] font-bold uppercase tracking-widest text-brand-muted">Status</th>
                  <th className="p-6 text-[10px] font-bold uppercase tracking-widest text-brand-muted">Due Date</th>
                  <th className="p-6 text-right text-[10px] font-bold uppercase tracking-widest text-brand-muted">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paged.pageItems.map((invoice, index) => (
                  <motion.tr
                    key={invoice.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03 }}
                    className="group hover:bg-brand-navy/[0.01]"
                  >
                    <td className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="flex size-10 items-center justify-center rounded-xl bg-brand-navy/5 text-brand-navy">
                          <FileText size={18} />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-brand-navy">{invoice.invoiceNumber}</p>
                          <p className="text-[10px] uppercase tracking-widest text-brand-muted">{invoice.srNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-6">
                      <div className="flex items-center gap-2">
                        {invoice.customerType === "corporate" ? <Building2 size={14} className="text-brand-muted" /> : <User size={14} className="text-brand-muted" />}
                        <div>
                          <p className="text-xs font-bold text-brand-navy">{invoice.customerName}</p>
                          <p className="text-[10px] uppercase tracking-widest text-brand-muted">{invoice.customerType}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-6">
                      <p className="text-sm font-bold text-brand-navy">{money(invoice.netPayable)}</p>
                      <p className="text-[10px] uppercase tracking-widest text-brand-muted">Balance {money(invoice.balanceDue)}</p>
                    </td>
                    <td className="p-6">
                      <StatusBadge status={invoice.status} />
                    </td>
                    <td className="p-6">
                      <div className="flex items-center gap-2">
                        <Calendar size={14} className="text-brand-muted" />
                        <span className={cn("text-xs font-bold", invoice.status === "overdue" ? "text-status-emergency" : "text-brand-navy")}>
                          {formatDate(invoice.dueDate)}
                        </span>
                      </div>
                    </td>
                    <td className="p-6">
                      <div className="flex items-center justify-end gap-2">
                        {invoice.status === "overdue" && (
                          <button
                            onClick={async () => {
                              await invoiceRepository.sendPaymentReminder(invoice.id)
                              toast.success(`Reminder sent for ${invoice.invoiceNumber}`)
                            }}
                            className="rounded-lg p-2 text-brand-muted transition-colors hover:bg-brand-navy/5 hover:text-brand-gold"
                          >
                            <MessageSquare size={16} />
                          </button>
                        )}
                        <button
                          onClick={() => navigate(`/billing/invoices/${invoice.id}`)}
                          className="rounded-lg p-2 text-brand-muted transition-colors hover:text-brand-gold"
                        >
                          <ChevronRight size={20} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredInvoices.length > 0 && <Pager {...paged} noun="invoice" />}
      </AdminCard>
    </div>
  )
}

function parseInvoiceFilter(value: string | null): InvoiceStatus | "all" {
  switch (value) {
    case "unpaid":
    case "paid":
    case "overdue":
    case "draft":
    case "sent":
    case "partially_paid":
    case "cancelled":
    case "bad_debt":
      return value
    default:
      return "all"
  }
}

function buildInvoiceSearchParams(filter: InvoiceStatus | "all", searchQuery: string) {
  const params = new URLSearchParams()

  if (filter !== "all") {
    params.set("status", filter)
  }

  const normalizedSearch = searchQuery.trim()
  if (normalizedSearch) {
    params.set("search", normalizedSearch)
  }

  return params
}

function handleFilterChange(
  nextFilter: InvoiceStatus | "all",
  searchQuery: string,
  setFilter: React.Dispatch<React.SetStateAction<InvoiceStatus | "all">>,
  setSearchParams: ReturnType<typeof useSearchParams>[1],
) {
  setFilter(nextFilter)
  setSearchParams(buildInvoiceSearchParams(nextFilter, searchQuery), { replace: true })
}

function FilterButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-widest transition-all",
        active ? "bg-brand-navy text-brand-gold" : "border border-border bg-white text-brand-muted hover:border-brand-gold",
      )}
    >
      {label}
    </button>
  )
}

function StatusBadge({ status }: { status: InvoiceStatus }) {
  const statusMap: Record<InvoiceStatus, { label: string; className: string }> = {
    draft: { label: "Draft", className: "bg-brand-navy/5 text-brand-navy" },
    sent: { label: "Sent", className: "bg-brand-gold/10 text-brand-gold" },
    unpaid: { label: "Unpaid", className: "bg-brand-navy/5 text-brand-navy" },
    partially_paid: { label: "Partial", className: "bg-brand-gold/10 text-brand-gold" },
    paid: { label: "Paid", className: "bg-status-completed/10 text-status-completed" },
    overdue: { label: "Overdue", className: "bg-status-emergency/10 text-status-emergency" },
    cancelled: { label: "Cancelled", className: "bg-brand-muted/10 text-brand-muted" },
    bad_debt: { label: "Bad Debt", className: "bg-brand-navy text-white" },
  }

  const config = statusMap[status]
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest", config.className)}>
      {config.label}
    </span>
  )
}
