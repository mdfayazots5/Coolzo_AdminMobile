/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { AdminCard } from "@/components/shared/Cards"
import { InlineLoader } from "@/components/shared/Layout"
import { inventoryRepository, StockMovement } from "@/core/network/inventory-repository"
import { userRepository } from "@/core/network/user-repository"
import { Search, Download } from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn } from "@/lib/utils"
import { actorName, downloadCsv, EmptyState, Pager, usePaged } from "@/features/billing/shared"
import { movementLabel, movementQuantity, movementReference, movementTime } from "./movements"

type Filter = "all" | "IN" | "OUT" | "ADJ" | "RET"

export default function StockMovementLedger() {
  const [movements, setMovements] = React.useState<StockMovement[]>([])
  const [partCodes, setPartCodes] = React.useState<Record<string, string>>({})
  const [people, setPeople] = React.useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = React.useState(true)
  const [filter, setFilter] = React.useState<Filter>("all")
  const [searchTerm, setSearchTerm] = React.useState("")

  React.useEffect(() => {
    const fetchMovements = async () => {
      try {
        setMovements(await inventoryRepository.getStockMovements({}))
      } catch (error) {
        console.error(error)
      } finally {
        setIsLoading(false)
      }
    }
    void fetchMovements()
    // Names and part codes are extras: the ledger still shows without them (not every role may read users).
    void inventoryRepository
      .getParts({})
      .then((parts) => setPartCodes(Object.fromEntries(parts.map((part) => [part.id, part.partCode]))))
      .catch(() => {})
    void userRepository
      .getUsers({ pageNumber: 1, pageSize: 100 })
      .then((users) => setPeople(Object.fromEntries(users.map((user) => [user.userName, user.name]))))
      .catch(() => {})
  }, [])

  const person = (actor: string) => people[actor] || actorName(actor)
  const query = searchTerm.trim().toLowerCase()
  const filtered = movements.filter(
    (movement) =>
      (filter === "all" || movement.type === filter) &&
      [movement.partName, partCodes[movement.partId], movement.referenceId, person(movement.actor), movement.notes]
        .some((value) => (value ?? "").toLowerCase().includes(query)),
  )
  const paged = usePaged<StockMovement>(filtered, 20)

  if (isLoading) return <InlineLoader className="h-screen" />

  const exportLedger = () =>
    downloadCsv("stock-ledger.csv", [
      ["Date", "Part code", "Part", "Type", "Quantity", "Balance", "Reference", "Reason", "By"],
      ...filtered.map((move) => [
        movementTime(move.timestamp),
        partCodes[move.partId] ?? "",
        move.partName,
        movementLabel(move.type),
        movementQuantity(move),
        move.balanceAfter,
        movementReference(move),
        move.notes ?? "",
        person(move.actor),
      ]),
    ])

  const columns = "lg:grid lg:grid-cols-[150px_1.4fr_1.4fr_60px_70px_1fr] lg:items-center lg:gap-4"

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Stock Movement Ledger</h1>
          <p className="text-sm text-brand-muted">Every change to stock, newest first</p>
        </div>
        <AdminButton variant="outline" icon={<Download size={18} />} disabled={filtered.length === 0} onClick={exportLedger}>
          Export Ledger
        </AdminButton>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-muted" />
          <input
            type="text"
            placeholder="Search by part, reference, reason or person..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-border rounded-2xl text-sm focus:ring-2 focus:ring-brand-gold outline-none transition-all"
            value={searchTerm}
            onChange={(event) => {
              setSearchTerm(event.target.value)
              paged.setPage(1)
            }}
          />
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 md:pb-0">
          {([["all", "All"], ["IN", "Stock In"], ["OUT", "Stock Out"], ["ADJ", "Adjustments"], ["RET", "Returns"]] as const).map(([value, label]) => (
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
        <EmptyState message={movements.length === 0 ? "No stock movements yet." : "No movement matches this search or filter."} />
      ) : (
        <AdminCard className="overflow-hidden p-0">
          <div className={cn("hidden border-b border-border px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-brand-muted", columns)}>
            <span>Date</span>
            <span>Part</span>
            <span>What happened</span>
            <span className="text-right">Qty</span>
            <span className="text-right">Balance</span>
            <span>By</span>
          </div>
          <ul className="divide-y divide-border">
            {paged.pageItems.map((move) => (
              <li key={move.id} className={cn("px-4 py-3 [overflow-wrap:anywhere]", columns)}>
                <span className="block text-xs text-brand-muted lg:text-sm lg:text-brand-navy">{movementTime(move.timestamp)}</span>
                <span className="block min-w-0">
                  <span className="block text-sm font-bold text-brand-navy">{move.partName}</span>
                  {partCodes[move.partId] && <span className="block text-xs text-brand-muted">{partCodes[move.partId]}</span>}
                </span>
                <span className="block min-w-0">
                  <span className="block text-sm text-brand-navy">
                    {movementLabel(move.type)}
                    {movementReference(move) ? ` · ${movementReference(move)}` : ""}
                  </span>
                  <span className="block text-xs text-brand-muted">
                    {move.notes ? `Reason: ${move.notes}` : move.type === "ADJ" ? "Reason not recorded" : ""}
                  </span>
                </span>
                <span
                  className={cn(
                    "block text-sm font-bold lg:text-right",
                    move.type === "IN" ? "text-status-completed" : move.type === "OUT" ? "text-status-emergency" : "text-brand-navy",
                  )}
                >
                  <span className="text-xs font-normal text-brand-muted lg:hidden">Qty </span>
                  {movementQuantity(move)}
                </span>
                <span className="block text-sm text-brand-navy lg:text-right">
                  <span className="text-xs text-brand-muted lg:hidden">Balance </span>
                  {move.balanceAfter}
                </span>
                <span className="block text-xs text-brand-muted lg:text-sm lg:text-brand-navy">{person(move.actor)}</span>
              </li>
            ))}
          </ul>
          <Pager {...paged} noun="movement" />
        </AdminCard>
      )}
    </div>
  )
}
