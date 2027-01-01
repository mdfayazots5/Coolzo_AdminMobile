/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { motion } from "motion/react"
import { AdminCard } from "@/components/shared/Cards"
import { InlineLoader } from "@/components/shared/Layout"
import { estimateRepository, Estimate } from "@/core/network/estimate-repository"
import { 
  FileText, 
  Search, 
  Filter, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  ChevronRight,
  User,
  ArrowRight
} from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn, formatDate } from "@/lib/utils"
import { useNavigate } from "react-router-dom"
import { money, Pager, usePaged } from "@/features/billing/shared"

export default function EstimateList() {
  const navigate = useNavigate();
  const [estimates, setEstimates] = React.useState<Estimate[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [filter, setFilter] = React.useState<'all' | 'pending' | 'approved' | 'rejected' | 'expired'>('all')
  const [searchTerm, setSearchTerm] = React.useState("")

  React.useEffect(() => {
    const fetchEstimates = async () => {
      try {
        const data = await estimateRepository.getEstimates({});
        setEstimates(sortEstimates(data));
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchEstimates();
  }, [])

  const filteredEstimates = estimates.filter((estimate) => {
    const matchesFilter = filter === 'all' || estimate.status === filter;
    const matchesSearch = [estimate.estimateNumber, estimate.srNumber, estimate.customerName]
      .some((value) => value.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  const paged = usePaged<Estimate>(filteredEstimates, 10);

  if (isLoading) return <InlineLoader className="h-screen" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Estimates Management</h1>
          <p className="text-sm text-brand-muted">Track and approve field service estimates</p>
        </div>
        <div className="flex gap-2">
          <AdminButton variant="outline" icon={<AlertCircle size={18} />} onClick={() => setFilter('expired')}>Expiry Management</AdminButton>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-muted" />
          <input 
            type="text" 
            placeholder="Search by estimate, service request or customer..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-border rounded-2xl text-sm focus:ring-2 focus:ring-brand-gold outline-none transition-all"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 md:pb-0">
          <FilterButton active={filter === 'all'} onClick={() => setFilter('all')} label="All" />
          <FilterButton active={filter === 'pending'} onClick={() => setFilter('pending')} label="Pending" />
          <FilterButton active={filter === 'approved'} onClick={() => setFilter('approved')} label="Approved" />
          <FilterButton active={filter === 'rejected'} onClick={() => setFilter('rejected')} label="Rejected" />
          <FilterButton active={filter === 'expired'} onClick={() => setFilter('expired')} label="Expired" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {paged.pageItems.map((estimate, idx) => (
          <motion.div
            key={estimate.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
          >
            <EstimateCard estimate={estimate} onClick={() => navigate(`/estimates/${estimate.id}`)} />
          </motion.div>
        ))}
        {filteredEstimates.length === 0 && (
          <div className="text-center py-20 bg-white rounded-[40px] border border-dashed border-border">
            <FileText size={48} className="mx-auto text-brand-muted mb-4 opacity-20" />
            <p className="text-brand-muted">No estimates found matching your criteria.</p>
          </div>
        )}
        {filteredEstimates.length > 0 && <Pager {...paged} noun="estimate" />}
      </div>
    </div>
  )
}

function FilterButton({ active, onClick, label }: any) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all whitespace-nowrap",
        active ? "bg-brand-navy text-brand-gold" : "bg-white text-brand-muted border border-border hover:border-brand-gold"
      )}
    >
      {label}
    </button>
  )
}

function EstimateCard({ estimate, onClick }: { estimate: Estimate, onClick: () => void }) {
  const statusConfig = {
    pending: { icon: <Clock size={14} />, class: "bg-status-pending/10 text-status-pending", label: "Pending Approval" },
    approved: { icon: <CheckCircle2 size={14} />, class: "bg-status-completed/10 text-status-completed", label: "Approved" },
    rejected: { icon: <XCircle size={14} />, class: "bg-status-emergency/10 text-status-emergency", label: "Rejected" },
    expired: { icon: <AlertCircle size={14} />, class: "bg-brand-muted/10 text-brand-muted", label: "Expired" }
  };

  const config = statusConfig[estimate.status];

  return (
    <AdminCard 
      onClick={onClick}
      className="p-6 hover:shadow-xl transition-all cursor-pointer group"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex min-w-0 items-start gap-4">
          <div className={cn("hidden size-12 rounded-2xl sm:flex items-center justify-center shrink-0", config.class)}>
            <FileText size={24} />
          </div>
          <div className="min-w-0">
            <h3 className="whitespace-nowrap text-sm font-bold text-brand-navy sm:text-base">{estimate.estimateNumber}</h3>
            <div className="flex mb-1 mt-1">
              <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold uppercase flex items-center gap-1", config.class)}>
                {config.icon} {config.label}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-brand-muted">
              <span className="whitespace-nowrap font-bold text-brand-navy">{estimate.srNumber}</span>
              <span className="hidden size-1 bg-border rounded-full sm:block" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{estimate.customerName}</span>
              {estimate.expiryAt ? (
                <>
                  <span className="hidden size-1 bg-border rounded-full sm:block" />
                  <span>Expires {formatDate(estimate.expiryAt)}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {estimate.technicianName && (
          <div className="flex items-center gap-3">
            <div className="size-8 bg-brand-navy/5 rounded-full flex items-center justify-center text-brand-navy">
              <User size={14} />
            </div>
            <div>
              <p className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">Technician</p>
              <p className="text-xs font-bold text-brand-navy">{estimate.technicianName}</p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between lg:justify-end gap-8">
          <div className="text-right">
            <p className="text-lg font-bold text-brand-navy">{money(estimate.total)}</p>
            <p className="text-[10px] text-brand-muted font-bold uppercase tracking-widest">Total Amount</p>
          </div>
          <ChevronRight size={20} className="text-brand-gold group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
    </AdminCard>
  )
}

function sortEstimates(estimates: Estimate[]) {
  return [...estimates].sort((left, right) => {
    if (left.status === 'pending' && right.status === 'pending') {
      return new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime();
    }

    if (left.status === 'pending') {
      return -1;
    }

    if (right.status === 'pending') {
      return 1;
    }

    return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
  });
}
