/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { InlineLoader } from "@/components/shared/Layout"
import { customerRepository, Customer } from "@/core/network/customer-repository"
import { AlertTriangle, ChevronRight, Plus, Search } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { AdminButton } from "@/components/shared/AdminButton"
import { AdminCard } from "@/components/shared/Cards"
import { getApiErrorMessage } from "@/core/network/api-error"

const PAGE_SIZE = 25

type SortKey = "newest" | "name" | "outstanding" | "bookings"

const sorters: Record<SortKey, (a: Customer, b: Customer) => number> = {
  newest: (a, b) => b.customerSince.localeCompare(a.customerSince),
  name: (a, b) => a.name.localeCompare(b.name),
  outstanding: (a, b) => b.outstandingAmount - a.outstandingAmount,
  bookings: (a, b) => b.totalServices - a.totalServices,
}

const money = (value: number) => `₹${value.toLocaleString("en-IN")}`

// The server flags risk from unpaid amounts and open support tickets.
const riskReason = (customer: Customer) => {
  if (customer.riskLevel === "low") return ""
  const tickets = customer.openSupportTicketCount ?? 0
  return [
    customer.outstandingAmount > 0 ? `${money(customer.outstandingAmount)} unpaid` : "",
    tickets > 0 ? `${tickets} open ticket${tickets === 1 ? "" : "s"}` : "",
  ].filter(Boolean).join(", ") || `${customer.riskLevel} risk`
}

export default function CustomerListScreen() {
  const navigate = useNavigate()
  const [customers, setCustomers] = React.useState<Customer[]>([])
  const [query, setQuery] = React.useState("")
  const [sortKey, setSortKey] = React.useState<SortKey>("newest")
  const [page, setPage] = React.useState(1)
  const [hasMore, setHasMore] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(true)
  const [errorMessage, setErrorMessage] = React.useState("")
  const [retryKey, setRetryKey] = React.useState(0)
  const [searchTerm, setSearchTerm] = React.useState("")

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchTerm(query.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [query])

  React.useEffect(() => {
    let isCurrent = true
    const load = async () => {
      setIsLoading(true)
      setErrorMessage("")
      try {
        const data = await customerRepository.getCustomers({
          searchTerm: searchTerm || undefined,
          pageNumber: page,
          pageSize: PAGE_SIZE,
        })
        if (!isCurrent) return
        setCustomers((current) => (page === 1 ? data : [...current, ...data]))
        setHasMore(data.length === PAGE_SIZE)
      } catch (error) {
        if (isCurrent) setErrorMessage(getApiErrorMessage(error, "Unable to load customers"))
      } finally {
        if (isCurrent) setIsLoading(false)
      }
    }
    void load()
    return () => {
      isCurrent = false
    }
  }, [searchTerm, page, retryKey])

  const rows = React.useMemo(() => [...customers].sort(sorters[sortKey]), [customers, sortKey])
  const open = (customer: Customer) => navigate(`/customers/${customer.id}`)

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Customer Management</h1>
          <p className="text-sm text-brand-muted">View and manage all customer records and history</p>
        </div>
        <AdminButton onClick={() => navigate("/customers/create")} iconLeft={<Plus size={18} />}>
          Add Customer
        </AdminButton>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative block flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" size={18} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, phone, or email..."
            aria-label="Search customers"
            className="w-full pl-10 pr-4 py-3 bg-brand-navy/5 border border-brand-navy/10 rounded-xl text-sm focus:border-brand-gold outline-none"
          />
        </label>
        <select
          value={sortKey}
          onChange={(event) => setSortKey(event.target.value as SortKey)}
          aria-label="Sort customers"
          className="rounded-xl border border-brand-navy/10 bg-white px-3 py-3 text-sm text-brand-navy outline-none focus:border-brand-gold"
        >
          <option value="newest">Sort: Newest first</option>
          <option value="name">Sort: Name</option>
          <option value="outstanding">Sort: Outstanding amount</option>
          <option value="bookings">Sort: Most bookings</option>
        </select>
      </div>

      {customers.length > 0 && (
        <p className="text-sm text-brand-muted">
          <span className="font-bold text-brand-navy">{customers.length}</span> customer{customers.length === 1 ? "" : "s"}
          {hasMore ? " shown. Load more to see the rest." : ""}
        </p>
      )}

      {errorMessage ? (
        <AdminCard className="space-y-3 p-8 text-center">
          <p className="text-sm text-brand-muted">{errorMessage}</p>
          <AdminButton onClick={() => setRetryKey((current) => current + 1)}>Retry</AdminButton>
        </AdminCard>
      ) : rows.length === 0 ? (
        isLoading ? <InlineLoader /> : (
          <AdminCard className="p-8 text-center text-sm text-brand-muted">
            {searchTerm ? "No customers match this search." : "No customers yet."}
          </AdminCard>
        )
      ) : (
        <>
          {/* Phone: compact rows */}
          <AdminCard className="divide-y divide-border md:hidden">
            {rows.map((customer) => (
              <button
                key={customer.id}
                type="button"
                onClick={() => open(customer)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-brand-navy">{customer.name}</p>
                  <p className="text-xs text-brand-muted">
                    {customer.phone}
                    {customer.amcStatus === "active" ? " · AMC active" : ""}
                  </p>
                  {riskReason(customer) && (
                    <p className="flex items-center gap-1 text-xs font-bold text-status-emergency">
                      <AlertTriangle size={12} /> {riskReason(customer)}
                    </p>
                  )}
                </div>
                <ChevronRight size={16} className="shrink-0 text-brand-muted" />
              </button>
            ))}
          </AdminCard>

          {/* Desktop: table */}
          <AdminCard className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-brand-navy/5 text-[11px] font-bold uppercase tracking-widest text-brand-muted">
                  <th className="p-3">Customer</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3">Since</th>
                  <th className="p-3 text-right">Bookings</th>
                  <th className="p-3">AMC</th>
                  <th className="p-3">Needs attention</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((customer) => (
                  <tr
                    key={customer.id}
                    onClick={() => open(customer)}
                    className="cursor-pointer border-t border-border hover:bg-brand-navy/[0.03]"
                  >
                    <td className="p-3">
                      <button type="button" className="text-left font-bold text-brand-navy">{customer.name}</button>
                      {customer.type !== "residential" && (
                        <span className="ml-2 text-xs capitalize text-brand-muted">{customer.type}</span>
                      )}
                    </td>
                    <td className="p-3 text-brand-navy">{customer.phone}</td>
                    <td className="p-3 text-brand-muted">{customer.customerSince}</td>
                    <td className="p-3 text-right text-brand-navy">{customer.totalServices}</td>
                    <td className="p-3 text-status-completed">{customer.amcStatus === "active" ? "Active" : ""}</td>
                    <td className="p-3 text-xs font-bold text-status-emergency">{riskReason(customer)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AdminCard>

          {hasMore && (
            <div className="flex justify-center">
              <AdminButton variant="outline" isLoading={isLoading} onClick={() => setPage((current) => current + 1)}>
                Load more
              </AdminButton>
            </div>
          )}
        </>
      )}
    </div>
  )
}
