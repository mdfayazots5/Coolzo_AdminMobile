/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { motion } from "motion/react"
import { AdminCard } from "@/components/shared/Cards"
import { PageHeader } from "@/components/shared/PageHeader"
import { SectionHeader, InlineLoader } from "@/components/shared/Layout"
import { amcRepository, AMCContract } from "@/core/network/amc-repository"
import { 
  RefreshCw, 
  Search, 
  AlertCircle,
  TrendingUp,
  Users,
  Calendar,
  FileText
} from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn, formatDate } from "@/lib/utils"
import { downloadCsv, EmptyState } from "@/features/billing/shared"
import { useNavigate } from "react-router-dom"

export default function AMCRenewalManagement() {
  const navigate = useNavigate();
  const [queue, setQueue] = React.useState<AMCContract[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [searchTerm, setSearchTerm] = React.useState("")
  const [windowDays, setWindowDays] = React.useState<number | null>(null)
  const [isUnavailable, setIsUnavailable] = React.useState(false)

  React.useEffect(() => {
    const fetchQueue = async () => {
      try {
        const data = await amcRepository.getRenewalQueue();
        setQueue(data);
      } catch (error) {
        console.error(error);
        setIsUnavailable(true);
      } finally {
        setIsLoading(false);
      }
    }
    fetchQueue();
  }, [])

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  }

  const handleExport = () =>
    downloadCsv("amc-renewals.csv", [
      ["Contract", "Customer", "Phone", "Plan", "Ends"],
      ...queue
        .filter((contract) => selectedIds.includes(contract.id))
        .map((contract) => [contract.contractNumber, contract.customerName, contract.customerPhone, contract.planType, contract.endDate.slice(0, 10)]),
    ])

  if (isLoading) return <InlineLoader className="h-screen" />;

  const filteredQueue = queue.filter((contract) =>
    (windowDays === null || daysUntil(contract.endDate) <= windowDays) &&
    [contract.customerName, contract.contractNumber, contract.customerPhone]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="AMC Renewal Management"
        subtitle="Contracts that are about to end"
      />

      {isUnavailable && (
      <div role="status" className="rounded-2xl border border-status-pending/30 bg-status-pending/10 p-4 text-sm font-semibold text-brand-navy">
        The renewal list is not available yet.
      </div>
      )}

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-brand-navy text-brand-gold rounded-2xl flex items-center justify-between shadow-xl"
        >
          <div className="flex items-center gap-4">
            <span className="text-sm font-bold">{selectedIds.length} Contracts Selected</span>
            <div className="h-4 w-px bg-brand-gold/20" />
            <button onClick={handleExport} className="text-xs font-bold uppercase tracking-widest hover:underline">Export CSV</button>
          </div>
        </motion.div>
      )}

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-muted" />
          <input 
            type="text" 
            placeholder="Search expiring contracts..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-border rounded-2xl text-sm focus:ring-2 focus:ring-brand-gold outline-none transition-all"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>
        <div className="flex gap-2">
          {([[null, "All"], [30, "Next 30 Days"], [60, "Next 60 Days"]] as const).map(([days, label]) => (
            <FilterButton key={label} active={windowDays === days} label={label} onClick={() => setWindowDays(days)} />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {!isUnavailable && filteredQueue.length === 0 && <EmptyState message={queue.length === 0 ? "No contracts are due for renewal." : "No contract matches this search or period."} actionLabel="View all contracts" onAction={() => navigate('/amc/contracts')} />}
        {filteredQueue.map((contract, idx) => (
          <motion.div
            key={contract.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
          >
            <RenewalCard 
              contract={contract} 
              selected={selectedIds.includes(contract.id)}
              onSelect={() => toggleSelect(contract.id)}
              onRenew={() => navigate(`/amc/enroll?renew=${contract.id}`)}
            />
          </motion.div>
        ))}
      </div>
    </div>
  )
}

const daysUntil = (date: string) => Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);

function FilterButton({ active, label, onClick }: any) {
  return (
    <button onClick={onClick} className={cn(
      "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all whitespace-nowrap",
      active ? "bg-brand-navy text-brand-gold" : "bg-white text-brand-muted border border-border hover:border-brand-gold"
    )}>
      {label}
    </button>
  )
}

function RenewalCard({ contract, selected, onSelect, onRenew }: any) {
  return (
    <AdminCard className={cn(
      "p-6 hover:shadow-xl transition-all group border-2",
      selected ? "border-brand-gold bg-brand-gold/5" : "border-transparent"
    )}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div 
            onClick={(e) => { e.stopPropagation(); onSelect(); }}
            className={cn(
              "size-6 rounded-lg border-2 flex items-center justify-center transition-all cursor-pointer",
              selected ? "bg-brand-gold border-brand-gold text-brand-navy" : "border-border bg-white"
            )}
          >
            {selected && <TrendingUp size={14} />}
          </div>
          <div>
                <div className="flex items-center gap-3 mb-1">
              <h3 className="font-bold text-brand-navy">{contract.customerName}</h3>
              <span className="px-2 py-0.5 bg-status-pending/10 text-status-pending rounded-full text-[10px] font-bold uppercase">
                {daysUntil(contract.endDate) < 0 ? "Ended" : `Expires in ${daysUntil(contract.endDate)} day${daysUntil(contract.endDate) === 1 ? "" : "s"}`}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-brand-muted">
              <span className="flex items-center gap-1"><FileText size={12} /> {contract.contractNumber}</span>
              <span className="size-1 bg-border rounded-full" />
              <span className="flex items-center gap-1"><Calendar size={12} /> Ends {formatDate(contract.endDate)}</span>
            </div>
          </div>
        </div>

        <div className="flex-1 max-w-xs">
          <div className="flex items-center gap-3">
            <div className="size-8 bg-brand-navy/5 rounded-full flex items-center justify-center text-brand-navy">
              <Users size={14} />
            </div>
            <div>
              <p className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">Plan</p>
              <p className="text-xs font-bold text-brand-navy">{contract.planType.toUpperCase()}</p>
            </div>
          </div>
        </div>

          <div className="flex items-center gap-3">
            <AdminButton size="sm" variant="outline" onClick={onRenew}>Renew</AdminButton>
          </div>
        </div>
    </AdminCard>
  )
}
