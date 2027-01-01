/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useRBAC } from "@/core/auth/RBACProvider"
import * as React from "react"
import { Search, Plus, ChevronRight } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { SectionHeader } from "@/components/shared/Layout"
import { AdminCard } from "@/components/shared/Cards"
import { AdminButton } from "@/components/shared/AdminButton"
import { AdminTextField } from "@/components/shared/AdminTextField"
import { AdminDropdown } from "@/components/shared/Pickers"
import { StatusBadge } from "@/components/shared/Badges"
import { branchRepository, Branch } from "@/core/network/branch-repository"
import { getApiErrorMessage } from "@/core/network/api-error"

export default function BranchManagementListScreen() {
  const { allows } = useRBAC()
  const navigate = useNavigate()
  const [branches, setBranches] = React.useState<Branch[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [errorMessage, setErrorMessage] = React.useState("")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("all")
  const deferredSearchQuery = React.useDeferredValue(searchQuery)

  const loadBranches = React.useCallback(async () => {
    setIsLoading(true)
    setErrorMessage("")

    try {
      const data = await branchRepository.getBranches({
        searchTerm: deferredSearchQuery.trim() || undefined,
        isActive: statusFilter === "all" ? undefined : statusFilter === "active",
      })
      setBranches(data)
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to load branches right now"))
    } finally {
      setIsLoading(false)
    }
  }, [deferredSearchQuery, statusFilter])

  React.useEffect(() => {
    void loadBranches()
  }, [loadBranches])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Branch Management</h1>
          <p className="text-sm text-brand-muted">Service centres, their managers and zones.</p>
        </div>
        {allows("user.create") && (
          <AdminButton onClick={() => navigate("/settings/branches/create")} iconLeft={<Plus size={18} />}>
            Add New Branch
          </AdminButton>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-[2fr,1fr]">
        <AdminTextField
          label="Search Branches"
          placeholder="Search by branch name, city, or address..."
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          prefixIcon={<Search size={18} />}
        />
        <AdminDropdown
          label="Status"
          options={[
            { label: "All branches", value: "all" },
            { label: "Active only", value: "active" },
            { label: "Inactive only", value: "inactive" },
          ]}
          value={statusFilter}
          onChange={setStatusFilter}
        />
      </div>

      <SectionHeader title="Operational Branches" />

      {isLoading ? (
        <div className="space-y-3" role="status" aria-label="Loading branches">
          {[0, 1, 2].map((row) => <div key={row} className="h-28 animate-pulse rounded-xl bg-brand-navy/5" />)}
        </div>
      ) : errorMessage ? (
        <div className="space-y-4 rounded-lg border border-destructive/20 bg-destructive/5 p-8 text-center">
          <div>
            <h3 className="text-lg font-bold text-brand-navy">Could not load branches</h3>
            <p className="text-sm text-brand-muted">{errorMessage}</p>
          </div>
          <AdminButton onClick={() => void loadBranches()}>Retry</AdminButton>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {branches.length === 0 && <p className="text-sm text-brand-muted">No branches found.</p>}
          {branches.map((branch) => {
            const sameName = branches.some((other) => other.id !== branch.id && other.name.trim().toLowerCase() === branch.name.trim().toLowerCase())
            return (
              <AdminCard
                key={branch.id}
                onClick={() => navigate(`/settings/branches/${branch.id}`)}
                className="cursor-pointer p-4 transition-all hover:border-brand-gold"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words line-clamp-2 text-base font-bold text-brand-navy" title={branch.name}>{branch.name}</h3>
                  <StatusBadge status={branch.isActive ? "completed" : "closed"}>
                    {branch.isActive ? "active" : "inactive"}
                  </StatusBadge>
                </div>
                <p className="text-sm text-brand-muted">{branch.city}</p>
                {sameName && (
                  <p className="mt-1 text-xs font-bold text-status-urgent">Another branch has the same name</p>
                )}
                <p className="mt-2 text-sm text-brand-navy">
                  Team <strong>{branch.technicianCount}</strong> - Open requests <strong>{branch.srCount}</strong>
                </p>
                <p className="text-sm text-brand-navy">Manager: {branch.managerName || "Not assigned"}</p>
                <p className="line-clamp-2 text-sm text-brand-muted">
                  {branch.zones.length > 0 ? `Zones: ${branch.zones.join(", ")}` : "No zones assigned"}
                </p>
                <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
                  <span className="text-xs text-brand-muted">Branch {branch.id}</span>
                  <span className="flex items-center text-sm font-bold text-brand-navy">View <ChevronRight size={18} /></span>
                </div>
              </AdminCard>
            )
          })}
        </div>
      )}
    </div>
  )
}
