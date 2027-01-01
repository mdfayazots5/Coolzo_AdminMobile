/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { useNavigate } from "react-router-dom"
import { ChevronRight, Filter, LayoutGrid, List, Plus, Search, Star } from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { AdminCard } from "@/components/shared/Cards"
import { StatusBadge } from "@/components/shared/Badges"
import { AdminTextField } from "@/components/shared/AdminTextField"
import { InlineLoader } from "@/components/shared/Layout"
import { AdminDropdown } from "@/components/shared/Pickers"
import { bookingLookupRepository, BookingZoneLookup } from "@/core/network/booking-lookup-repository"
import { useRBAC } from "@/core/auth/RBACProvider"
import { getApiErrorMessage } from "@/core/network/api-error"
import { Technician, technicianRepository, TechnicianStatus } from "@/core/network/technician-repository"
import { cn } from "@/lib/utils"
import { ratingLabel, slaScore } from "./labels"

type ViewMode = "grid" | "list"

const PAGE_SIZE = 20

const statusBadge = { available: "completed", "on-job": "assigned", "off-duty": "closed", "on-leave": "urgent" } as const

const availabilityOptions: { label: string; value: string }[] = [
  { label: "All statuses", value: "all" },
  { label: "Available", value: "available" },
  { label: "On Job", value: "on-job" },
  { label: "Off Duty", value: "off-duty" },
  { label: "On Leave", value: "on-leave" },
]

const minimumRatingOptions: { label: string; value: string }[] = [
  { label: "All ratings", value: "all" },
  { label: "4.5 and above", value: "4.5" },
  { label: "4.0 and above", value: "4.0" },
  { label: "3.5 and above", value: "3.5" },
]

export default function TechnicianListScreen() {
  const navigate = useNavigate()
  const { canCreate } = useRBAC()
  const [technicians, setTechnicians] = React.useState<Technician[]>([])
  const [zones, setZones] = React.useState<BookingZoneLookup[]>([])
  const [skillOptions, setSkillOptions] = React.useState<string[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [viewMode, setViewMode] = React.useState<ViewMode>("grid")
  const [errorMessage, setErrorMessage] = React.useState("")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [zoneFilter, setZoneFilter] = React.useState("all")
  const [skillFilter, setSkillFilter] = React.useState("all")
  const [availabilityFilter, setAvailabilityFilter] = React.useState("all")
  const [minimumRatingFilter, setMinimumRatingFilter] = React.useState("all")
  const [showFilters, setShowFilters] = React.useState(false)
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const deferredSearchQuery = React.useDeferredValue(searchQuery)

  React.useEffect(() => {
    const loadFilters = async () => {
      try {
        const [zoneData, allTechnicians] = await Promise.all([
          bookingLookupRepository.getZones(),
          technicianRepository.getTechnicians({}),
        ])

        setZones(zoneData)
        setSkillOptions(
          Array.from(
            new Set(
              allTechnicians
                .flatMap((technician) => technician.skills.map((skill) => skill.name))
                .filter((skillName) => skillName.trim().length > 0)
            )
          ).sort((left, right) => left.localeCompare(right))
        )
      } catch {
      }
    }

    void loadFilters()
  }, [])

  React.useEffect(() => {
    const loadTechnicians = async () => {
      setIsLoading(true)
      setErrorMessage("")
      setVisibleCount(PAGE_SIZE)

      try {
        const data = await technicianRepository.getTechnicians({
          searchTerm: deferredSearchQuery.trim() || undefined,
          zone: zoneFilter === "all" ? undefined : zoneFilter,
          skill: skillFilter === "all" ? undefined : skillFilter,
          availability: availabilityFilter === "all"
            ? undefined
            : (availabilityFilter as TechnicianStatus),
          minimumRating: minimumRatingFilter === "all" ? undefined : Number(minimumRatingFilter),
        })

        setTechnicians(data)
      } catch (error) {
        setTechnicians([])
        setErrorMessage(getApiErrorMessage(error, "Unable to load technician profiles"))
      } finally {
        setIsLoading(false)
      }
    }

    void loadTechnicians()
  }, [availabilityFilter, deferredSearchQuery, minimumRatingFilter, refreshKey, skillFilter, zoneFilter])

  const rated = technicians.filter((technician) => technician.rating > 0)
  const averageRating = rated.length > 0
    ? (rated.reduce((total, technician) => total + technician.rating, 0) / rated.length).toFixed(1)
    : ""

  const activeFilterCount = [zoneFilter, skillFilter, availabilityFilter, minimumRatingFilter]
    .filter((value) => value !== "all").length

  const zoneOptions = [
    { label: "All zones", value: "all" },
    ...zones.map((zone) => ({
      label: `${zone.name}${zone.cityName ? ` • ${zone.cityName}` : ""}`,
      value: zone.name,
    })),
  ]

  const skillDropdownOptions = [
    { label: "All skills", value: "all" },
    ...skillOptions.map((skillName) => ({ label: skillName, value: skillName })),
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Technician Management</h1>
          <p className="text-sm text-brand-muted">
            Zones, skills and availability of your technicians.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden rounded-lg border border-brand-navy/10 bg-brand-navy/5 p-1 md:flex">
            <button
              onClick={() => setViewMode("grid")}
              className={cn(
                "rounded-md p-2 transition-all",
                viewMode === "grid" ? "bg-white text-brand-navy shadow-sm" : "text-brand-muted hover:text-brand-navy"
              )}
              aria-label="Grid view"
            >
              <LayoutGrid size={18} />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={cn(
                "rounded-md p-2 transition-all",
                viewMode === "list" ? "bg-white text-brand-navy shadow-sm" : "text-brand-muted hover:text-brand-navy"
              )}
              aria-label="List view"
            >
              <List size={18} />
            </button>
          </div>
          {canCreate("team") && (
            <AdminButton onClick={() => navigate("/team/create")} iconLeft={<Plus size={18} />}>
              Add Technician
            </AdminButton>
          )}
        </div>
      </div>

      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <AdminTextField
            label="Search"
            placeholder="Search by name, code, phone, email, or skill..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            prefixIcon={<Search size={18} />}
            className="bg-white"
          />
        </div>
        <AdminButton
          variant="outline"
          className="md:hidden"
          onClick={() => setShowFilters((current) => !current)}
          aria-expanded={showFilters}
          iconLeft={<Filter size={16} />}
        >
          Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </AdminButton>
      </div>

      <div className={cn("gap-4 md:grid md:grid-cols-2 xl:grid-cols-4", showFilters ? "grid" : "hidden")}>
        <AdminDropdown
          label="Zone"
          options={zoneOptions}
          value={zoneFilter}
          onChange={setZoneFilter}
        />
        <AdminDropdown
          label="Skill"
          options={skillDropdownOptions}
          value={skillFilter}
          onChange={setSkillFilter}
        />
        <AdminDropdown
          label="Availability"
          options={availabilityOptions}
          value={availabilityFilter}
          onChange={setAvailabilityFilter}
        />
        <AdminDropdown
          label="Minimum Rating"
          options={minimumRatingOptions}
          value={minimumRatingFilter}
          onChange={setMinimumRatingFilter}
        />
      </div>

      {!isLoading && !errorMessage && (
        <p className="text-sm text-brand-muted">
          <span className="font-bold text-brand-navy">{technicians.length}</span> technician{technicians.length === 1 ? "" : "s"}
          {" · "}
          {averageRating ? `Average rating ${averageRating} (${rated.length} rated)` : "No ratings yet"}
        </p>
      )}

      {isLoading ? (
        <InlineLoader />
      ) : errorMessage ? (
        <div className="space-y-4 rounded-lg border border-destructive/20 bg-destructive/5 p-8 text-center">
          <div>
            <h3 className="text-lg font-bold text-brand-navy">Could not load technicians</h3>
            <p className="text-sm text-brand-muted">{errorMessage}</p>
          </div>
          <AdminButton onClick={() => setRefreshKey((current) => current + 1)}>
            Retry
          </AdminButton>
        </div>
      ) : technicians.length === 0 ? (
        <AdminCard className="p-10 text-center">
          <h3 className="text-lg font-bold text-brand-navy">No technicians match the current filters</h3>
          <p className="mt-2 text-sm text-brand-muted">
            Change the search or filters to see more technicians.
          </p>
        </AdminCard>
      ) : (
        <>
          <div
            className={cn(
              "grid gap-2 md:gap-3",
              viewMode === "grid" ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3" : "grid-cols-1"
            )}
          >
            {technicians.slice(0, visibleCount).map((technician) => (
              <TechnicianRow
                key={technician.id}
                technician={technician}
                onClick={() => navigate(`/team/${technician.id}`)}
              />
            ))}
          </div>
          {technicians.length > visibleCount && (
            <div className="flex justify-center">
              <AdminButton variant="outline" onClick={() => setVisibleCount((current) => current + PAGE_SIZE)}>
                Show more ({technicians.length - visibleCount} left)
              </AdminButton>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function TechnicianRow({ technician, onClick }: { key?: string; technician: Technician; onClick: () => void }) {
  const sla = slaScore(technician.performance.slaCompliance, technician.rating)

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-[12px] border border-border bg-brand-surface p-3 text-left transition-colors hover:border-brand-gold"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 truncate text-sm font-bold text-brand-navy">{technician.name}</h3>
          <StatusBadge status={statusBadge[technician.status]} className="shrink-0">
            {technician.status.replace("-", " ")}
          </StatusBadge>
        </div>
        <p className="truncate text-xs text-brand-muted">
          {technician.zones.join(", ")} · {technician.todayJobCount} job{technician.todayJobCount === 1 ? "" : "s"} today
        </p>
        <p className="flex flex-wrap items-center gap-x-3 text-xs">
          <span className="flex items-center gap-1 text-brand-navy">
            <Star size={12} className="text-status-pending" />
            {ratingLabel(technician.rating)}
          </span>
          <span className={cn("font-bold", sla.tone)}>{sla.text}</span>
          {technician.skills.length > 0 && (
            <span className="hidden min-w-0 truncate text-brand-muted md:inline">
              {technician.skills.slice(0, 3).map((skill) => skill.name).join(", ")}
            </span>
          )}
        </p>
      </div>
      <ChevronRight size={16} className="shrink-0 text-brand-muted" />
    </button>
  )
}
