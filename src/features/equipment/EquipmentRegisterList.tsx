/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { AdminCard } from "@/components/shared/Cards"
import { PageHeader } from "@/components/shared/PageHeader"
import { InlineLoader } from "@/components/shared/Layout"
import { equipmentRepository, Equipment } from "@/core/network/equipment-repository"
import { Wrench, Search, Plus, ChevronRight } from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn, formatDate } from "@/lib/utils"
import { useNavigate } from "react-router-dom"
import { EmptyState, Pager, usePaged } from "@/features/billing/shared"
import { EquipmentFormDialog } from "./EquipmentFormDialog"

/** Brand and model together, without a doubled "AC AC". */
export const unitName = (eq: Equipment) =>
  [eq.brand, eq.model].filter(Boolean).join(" ").replace(/\bAC(\s+AC)+\b/gi, "AC") || "AC unit"

const unitType = (eq: Equipment) =>
  [eq.type && eq.type.charAt(0).toUpperCase() + eq.type.slice(1), eq.capacity].filter(Boolean).join(" · ")

type UnitFilter = "all" | "amc" | "expired"

const isOutOfWarranty = (eq: Equipment) => !!eq.warrantyExpiry && new Date(eq.warrantyExpiry).getTime() < Date.now()

export default function EquipmentRegisterList() {
  const navigate = useNavigate()
  const [equipment, setEquipment] = React.useState<Equipment[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [searchTerm, setSearchTerm] = React.useState("")
  const [filter, setFilter] = React.useState<UnitFilter>("all")
  const [isRegistering, setIsRegistering] = React.useState(false)

  React.useEffect(() => {
    const fetchEquipment = async () => {
      try {
        setEquipment(await equipmentRepository.getEquipment({}))
      } catch (error) {
        console.error(error)
      } finally {
        setIsLoading(false)
      }
    }
    void fetchEquipment()
  }, [])

  const query = searchTerm.trim().toLowerCase()
  const filtered = equipment.filter(
    (eq) =>
      (filter === "all" || (filter === "amc" ? eq.isUnderAMC : isOutOfWarranty(eq))) &&
      [eq.customerName, eq.equipmentId, eq.brand, eq.model].some((value) => (value ?? "").toLowerCase().includes(query)),
  )
  const paged = usePaged<Equipment>(filtered, 15)

  if (isLoading) return <InlineLoader className="h-screen" />

  const columns = "lg:grid lg:grid-cols-[1.3fr_1.2fr_1.2fr_110px_90px_20px] lg:items-center lg:gap-4"

  return (
    <div className="space-y-6">
      <PageHeader
        title="Equipment Register"
        subtitle="Every AC unit serviced by the company"
        actions={
          <AdminButton icon={<Plus size={18} />} onClick={() => setIsRegistering(true)}>Register Equipment</AdminButton>
        }
      />

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-muted" />
          <input
            type="text"
            placeholder="Search by ID, customer, brand or model..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-border rounded-2xl text-sm focus:ring-2 focus:ring-brand-gold outline-none transition-all"
            value={searchTerm}
            onChange={(event) => {
              setSearchTerm(event.target.value)
              paged.setPage(1)
            }}
          />
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 md:pb-0">
          {([["all", "All Units"], ["amc", "Under AMC"], ["expired", "Out of Warranty"]] as const).map(([value, label]) => (
            <button
              key={value}
              onClick={() => {
                setFilter(value)
                paged.setPage(1)
              }}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all whitespace-nowrap",
                filter === value ? "bg-brand-navy text-brand-gold" : "bg-white text-brand-muted border border-border hover:border-brand-gold",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState message={equipment.length === 0 ? "No equipment registered yet." : "No equipment matches this search or filter."} />
      ) : (
        <AdminCard className="overflow-hidden p-0">
          <div className={cn("hidden border-b border-border px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-brand-muted", columns)}>
            <span>Unit</span>
            <span>Customer</span>
            <span>Location</span>
            <span>Last service</span>
            <span>AMC</span>
            <span />
          </div>
          <ul className="divide-y divide-border">
            {paged.pageItems.map((eq) => (
              <li key={eq.id}>
                <button onClick={() => navigate(`/equipment/${eq.id}`)} className={cn("block w-full px-4 py-3 text-left hover:bg-brand-navy/[0.02]", columns)}>
                  <span className="flex min-w-0 items-center gap-3">
                    <Wrench size={16} className="shrink-0 text-brand-muted" />
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="block text-sm font-bold text-brand-navy">{unitName(eq)}</span>
                      <span className="block text-xs text-brand-muted">
                        {[eq.equipmentId, unitType(eq)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </span>
                  <span className="block min-w-0 text-sm text-brand-navy [overflow-wrap:anywhere]">{eq.customerName}</span>
                  <span className="block min-w-0 text-xs text-brand-muted [overflow-wrap:anywhere]">{eq.locationLabel || "Location not recorded"}</span>
                  <span className="block text-xs text-brand-navy">
                    <span className="text-brand-muted lg:hidden">Last service: </span>
                    {eq.lastServiceDate ? formatDate(eq.lastServiceDate) : "Never"}
                  </span>
                  <span className={cn("block text-xs font-bold", eq.isUnderAMC ? "text-status-completed" : "text-brand-muted")}>
                    {eq.isUnderAMC ? "Active" : "No AMC"}
                  </span>
                  <ChevronRight size={16} className="hidden text-brand-gold lg:block" />
                </button>
              </li>
            ))}
          </ul>
          <Pager {...paged} noun="unit" />
        </AdminCard>
      )}

      {isRegistering && <EquipmentFormDialog onClose={() => setIsRegistering(false)} onSaved={(id) => navigate(`/equipment/${id}`)} />}
    </div>
  )
}
