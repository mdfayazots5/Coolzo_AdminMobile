/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { Search } from "lucide-react"
import { Customer, customerRepository } from "@/core/network/customer-repository"
import { Req } from "./shared"

export interface PickedServiceRequest {
  id: string
  number: string
  title: string
}

/** Find a customer by name or phone, so nobody has to type database ids. */
export function CustomerPicker({
  selected,
  onSelect,
}: {
  selected: Customer | null
  onSelect: (customer: Customer | null) => void
}) {
  const fieldId = React.useId()
  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<Customer[]>([])
  const [state, setState] = React.useState<"idle" | "loading" | "done" | "error">("idle")

  React.useEffect(() => {
    const term = query.trim()
    if (term.length < 2) {
      setResults([])
      setState("idle")
      return
    }

    let cancelled = false
    setState("loading")
    const timer = window.setTimeout(async () => {
      try {
        const found = await customerRepository.getCustomers({ searchTerm: term, pageNumber: 1, pageSize: 8 })
        if (!cancelled) {
          setResults(found)
          setState("done")
        }
      } catch {
        if (!cancelled) {
          setState("error")
        }
      }
    }, 300)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query])

  if (selected) {
    return (
      <div className="rounded-2xl border border-brand-gold bg-brand-gold/5 p-4">
        <p className="text-sm font-bold text-brand-navy">{selected.name}</p>
        <p className="text-xs text-brand-muted">
          {selected.phone}
          {selected.primaryAddressSummary ? ` · ${selected.primaryAddressSummary}` : ""}
        </p>
        <button type="button" onClick={() => onSelect(null)} className="mt-2 text-xs font-bold text-brand-navy underline">
          Choose another customer
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <label htmlFor={fieldId} className="block text-[11px] font-semibold uppercase tracking-wider text-brand-muted">
        Customer<Req />
      </label>
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
        <input
          id={fieldId}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name or phone"
          autoComplete="off"
          className="h-11 w-full rounded-[8px] border border-input bg-white pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-gold"
        />
      </div>
      {state === "loading" && <p className="text-xs text-brand-muted">Searching...</p>}
      {state === "error" && <p className="text-xs text-status-emergency">Could not search customers. Try again.</p>}
      {state === "done" && results.length === 0 && <p className="text-xs text-brand-muted">No customer matches this search.</p>}
      {state === "done" && results.length === 8 && <p className="text-xs text-brand-muted">Showing the first 8. Type more of the name or phone to narrow.</p>}
      {state === "done" &&
        results.map((customer) => (
          <button
            key={customer.id}
            type="button"
            onClick={() => {
              setQuery("")
              onSelect(customer)
            }}
            className="block w-full rounded-xl border border-border bg-white p-3 text-left transition-colors hover:border-brand-gold"
          >
            <span className="block text-sm font-bold text-brand-navy">{customer.name}</span>
            <span className="block text-xs text-brand-muted">
              {customer.phone}
              {customer.primaryAddressSummary ? ` · ${customer.primaryAddressSummary}` : ""}
            </span>
          </button>
        ))}
    </div>
  )
}

/** The chosen customer's service requests, read from their service history. */
export function useCustomerServiceRequests(customerId?: string) {
  const [requests, setRequests] = React.useState<PickedServiceRequest[]>([])

  React.useEffect(() => {
    setRequests([])
    if (!customerId) {
      return
    }

    let cancelled = false
    void customerRepository
      .getCustomerById(customerId)
      .then((customer) => {
        if (cancelled || !customer) {
          return
        }

        const found = new Map<string, PickedServiceRequest>()
        customer.serviceHistory.forEach((item) => {
          // The history id carries the service request id in its fourth part.
          const id = item.id.split(":")[3]
          if (item.historyType === "ServiceRequest" && id && !found.has(id)) {
            found.set(id, { id, number: item.referenceNumber, title: item.title })
          }
        })
        setRequests([...found.values()])
      })
      .catch(() => {
        // The link to a service request is optional.
      })

    return () => {
      cancelled = true
    }
  }, [customerId])

  return requests
}
