/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { motion, AnimatePresence } from "motion/react"
import { cn } from "@/lib/utils"
import { FilterBar } from "@/components/shared/FilterBar"
import { SRCard } from "@/components/shared/SRCard"
import { serviceRequestRepository, ServiceRequest } from "@/core/network/service-request-repository"
import { Plus, LayoutGrid, List } from "lucide-react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { AdminButton } from "@/components/shared/AdminButton"
import { toast } from "sonner"
import { formatDay, isPastDay } from "./format"

type SortOrder = "overdue" | "soonest" | "latest"

const isOpen = (sr: ServiceRequest) => !["completed", "closed", "cancelled"].includes(sr.status)
const isOverdue = (sr: ServiceRequest) => isOpen(sr) && isPastDay(sr.scheduling.requestedDate)
const byVisitDate = (a: ServiceRequest, b: ServiceRequest) =>
  a.scheduling.requestedDate.localeCompare(b.scheduling.requestedDate)

export default function SRListScreen() {
  const [srs, setSrs] = React.useState<ServiceRequest[]>([])
  const [query, setQuery] = React.useState("")
  const [sortOrder, setSortOrder] = React.useState<SortOrder>("overdue")
  const [isLoading, setIsLoading] = React.useState(true)
  const [hasError, setHasError] = React.useState(false)
  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid')
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const fetchSRs = React.useCallback(async () => {
    setIsLoading(true)
    setHasError(false)
    try {
      const status = searchParams.get('status') || undefined
      setSrs(await serviceRequestRepository.getSRs({ status }))
    } catch (error) {
      console.error(error)
      setHasError(true)
    } finally {
      setIsLoading(false)
    }
  }, [searchParams])

  React.useEffect(() => {
    void fetchSRs()
  }, [fetchSRs])

  const visibleSrs = React.useMemo(() => {
    const lowerQuery = query.toLowerCase()
    const matches = srs.filter(sr =>
      sr.srNumber.toLowerCase().includes(lowerQuery) ||
      sr.customer.name.toLowerCase().includes(lowerQuery) ||
      sr.customer.phone.includes(query)
    )

    return matches.sort((a, b) => {
      if (sortOrder === "latest") return byVisitDate(b, a)
      if (sortOrder === "overdue") {
        // overdue first, then other open requests, then finished ones
        const rank = (sr: ServiceRequest) => (isOverdue(sr) ? 0 : isOpen(sr) ? 1 : 2)
        if (rank(a) !== rank(b)) return rank(a) - rank(b)
      }
      return byVisitDate(a, b)
    })
  }, [srs, query, sortOrder])

  const overdueCount = srs.filter(isOverdue).length

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Service Requests</h1>
          <p className="text-sm text-brand-muted">Manage and track all customer service jobs</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-brand-navy/5 p-1 rounded-lg border border-brand-navy/10">
            <button
              aria-label="Grid view"
              onClick={() => setViewMode('grid')}
              className={cn(
                "p-2 rounded-md transition-all",
                viewMode === 'grid' ? "bg-white text-brand-navy shadow-sm" : "text-brand-muted hover:text-brand-navy"
              )}
            >
              <LayoutGrid size={18} />
            </button>
            <button
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={cn(
                "p-2 rounded-md transition-all",
                viewMode === 'list' ? "bg-white text-brand-navy shadow-sm" : "text-brand-muted hover:text-brand-navy"
              )}
            >
              <List size={18} />
            </button>
          </div>
          <AdminButton
            onClick={() => navigate('/service-requests/create')}
            iconLeft={<Plus size={18} />}
          >
            Create SR
          </AdminButton>
        </div>
      </div>

      <FilterBar
        onSearch={setQuery}
        onFilter={() => toast.info("Advanced filters coming soon")}
        placeholder="Search SR#, Customer, Phone..."
      />

      {isLoading ? (
        <div role="status" aria-label="Loading service requests" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-40 animate-pulse rounded-xl bg-brand-navy/5" />
          ))}
        </div>
      ) : hasError ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="mb-3 text-sm text-brand-muted">Service requests could not be loaded.</p>
          <AdminButton variant="outline" size="sm" onClick={() => void fetchSRs()}>Retry</AdminButton>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-brand-muted">
              {visibleSrs.length} request{visibleSrs.length === 1 ? "" : "s"}
              {overdueCount > 0 && <span className="font-bold text-status-emergency"> • {overdueCount} overdue</span>}
            </p>
            <label className="flex items-center gap-2 text-sm text-brand-muted">
              Sort
              <select
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value as SortOrder)}
                className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-brand-navy"
              >
                <option value="overdue">Overdue first</option>
                <option value="soonest">Visit date: oldest</option>
                <option value="latest">Visit date: newest</option>
              </select>
            </label>
          </div>
          {visibleSrs.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-brand-muted">
              {srs.length === 0 ? "No service requests yet." : "No service requests match your search."}
            </div>
          )}
          <div className={cn(
            "grid gap-4",
            viewMode === 'grid' ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3" : "grid-cols-1"
          )}>
            <AnimatePresence mode="popLayout">
              {visibleSrs.map((sr, index) => (
                <motion.div
                  key={sr.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: Math.min(index, 8) * 0.05 }}
                  className="relative"
                >
                  {isOverdue(sr) && (
                    <span className="absolute -top-2 left-4 z-10 rounded-full bg-status-emergency px-2 py-0.5 text-xs font-bold text-white">
                      Overdue
                    </span>
                  )}
                  <SRCard
                    sr={{ ...sr, scheduling: { ...sr.scheduling, requestedDate: `Visit ${formatDay(sr.scheduling.requestedDate)}` } }}
                    onClick={() => navigate(`/service-requests/${sr.id}`)}
                    className={viewMode === 'list' ? "flex flex-row items-center gap-6" : ""}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </>
      )}
    </div>
  )
}
