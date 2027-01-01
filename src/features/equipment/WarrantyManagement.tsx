/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { motion } from "motion/react"
import { AdminCard } from "@/components/shared/Cards"
import { SectionHeader, InlineLoader } from "@/components/shared/Layout"
import { equipmentRepository, WarrantyRecord } from "@/core/network/equipment-repository"
import { 
  ShieldCheck, 
  Search, 
  User, 
  ChevronRight,
  AlertTriangle,
  Clock
} from "lucide-react"
import { cn, formatDate } from "@/lib/utils"
import { EmptyState, Pager, usePaged } from "@/features/billing/shared"
import { useNavigate } from "react-router-dom"

export default function WarrantyManagement() {
  const navigate = useNavigate();
  const [warranties, setWarranties] = React.useState<WarrantyRecord[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [filter, setFilter] = React.useState<'all' | 'active' | 'expiring' | 'expired' | null>(null)
  const [searchTerm, setSearchTerm] = React.useState("")
  const [isUnavailable, setIsUnavailable] = React.useState(false)

  React.useEffect(() => {
    const fetchWarranties = async () => {
      try {
        const data = await equipmentRepository.getWarrantyRecords({});
        setWarranties(data);
      } catch (error) {
        console.error(error);
        setIsUnavailable(true);
      } finally {
        setIsLoading(false);
      }
    }
    fetchWarranties();
  }, [])

  const normalized = warranties.map((warranty) => {
    const daysLeft = Math.ceil((new Date(warranty.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    const status = daysLeft < 0 ? 'expired' : daysLeft <= 30 ? 'expiring' : 'active';
    return { ...warranty, status, daysLeft };
  });

  // Opens on what needs action; on everything when nothing is about to expire.
  const shown = filter ?? (normalized.some((item) => item.status === 'expiring') ? 'expiring' : 'all');

  const filteredWarranties = normalized.filter((warranty) => {
    const matchesFilter = shown === 'all' || warranty.status === shown;
    const matchesSearch = [warranty.equipmentDisplayId, warranty.partName, warranty.customerName]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesFilter && matchesSearch;
  });
  const paged = usePaged<(typeof normalized)[number]>(filteredWarranties, 10);

  if (isLoading) return <InlineLoader className="h-screen" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Warranty Management</h1>
        <p className="text-sm text-brand-muted">Warranty cover on invoiced services</p>
      </div>

      {isUnavailable && (
      <div role="status" className="rounded-2xl border border-status-pending/30 bg-status-pending/10 p-4 text-sm font-semibold text-brand-navy">
        The warranty list could not be loaded.
      </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <button type="button" onClick={() => setFilter('active')} aria-pressed={shown === 'active'} className={cn("p-6 bg-brand-navy text-brand-gold rounded-[12px] flex flex-col justify-between text-left", shown === 'active' && "ring-2 ring-brand-gold ring-offset-2")}>
          <ShieldCheck size={32} className="mb-4 opacity-50" />
          <div>
            <p className="text-3xl font-bold">{isUnavailable ? '—' : normalized.filter((item) => item.status === 'active').length}</p>
            <p className="text-xs font-bold uppercase tracking-widest opacity-60">Active Warranties</p>
          </div>
        </button>
        <button type="button" onClick={() => setFilter('expiring')} aria-pressed={shown === 'expiring'} className={cn("p-6 bg-status-pending text-white rounded-[12px] flex flex-col justify-between text-left", shown === 'expiring' && "ring-2 ring-brand-gold ring-offset-2")}>
          <Clock size={32} className="mb-4 opacity-50" />
          <div>
            <p className="text-3xl font-bold">{isUnavailable ? '—' : normalized.filter((item) => item.status === 'expiring').length}</p>
            <p className="text-xs font-bold uppercase tracking-widest opacity-60">Expiring Soon</p>
          </div>
        </button>
        <button type="button" onClick={() => setFilter('expired')} aria-pressed={shown === 'expired'} className={cn("p-6 bg-white border border-border rounded-[12px] flex flex-col justify-between text-left", shown === 'expired' && "ring-2 ring-brand-gold ring-offset-2")}>
          <AlertTriangle size={32} className="mb-4 text-status-emergency opacity-50" />
          <div>
            <p className="text-3xl font-bold text-brand-navy">{isUnavailable ? '—' : normalized.filter((item) => item.status === 'expired').length}</p>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-muted">Expired</p>
          </div>
        </button>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-muted" />
          <input 
            type="text" 
            placeholder="Search by invoice, service or customer..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-border rounded-2xl text-sm focus:ring-2 focus:ring-brand-gold outline-none transition-all"
            value={searchTerm}
            onChange={(event) => {
              setSearchTerm(event.target.value);
              paged.setPage(1);
            }}
          />
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <button onClick={() => setFilter('all')} className={cn("px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest", shown === 'all' ? "bg-brand-navy text-brand-gold" : "bg-white text-brand-muted border border-border")}>All</button>
          <button onClick={() => setFilter('active')} className={cn("px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest", shown === 'active' ? "bg-brand-navy text-brand-gold" : "bg-white text-brand-muted border border-border")}>Active</button>
          <button onClick={() => setFilter('expiring')} className={cn("px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest", shown === 'expiring' ? "bg-brand-navy text-brand-gold" : "bg-white text-brand-muted border border-border")}>Expiring</button>
          <button onClick={() => setFilter('expired')} className={cn("px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest", shown === 'expired' ? "bg-brand-navy text-brand-gold" : "bg-white text-brand-muted border border-border")}>Expired</button>
        </div>
      </div>

      <AdminCard className="overflow-hidden">
        {filteredWarranties.length === 0 && <EmptyState className="m-4" message={isUnavailable ? "Warranties could not be loaded." : warranties.length === 0 ? "No warranties recorded yet." : searchTerm ? "No warranty matches this search." : shown === 'expiring' ? "No warranties expire in the next 30 days." : shown === 'expired' ? "No expired warranties." : "No active warranties."} />}
        <div className={cn("overflow-x-auto", filteredWarranties.length === 0 && "hidden")}>
          <table className="w-full">
            <thead>
              <tr className="text-left border-b border-border bg-brand-navy/[0.02]">
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Invoice</th>
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Service</th>
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Cover Start</th>
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Warranty Expiry</th>
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Customer</th>
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {paged.pageItems.map(w => (
                <tr key={w.id} className="hover:bg-brand-navy/[0.01] transition-colors group">
                  <td className="p-6">
                    <button onClick={() => navigate(`/billing/invoices/${w.id}`)} className="text-sm font-bold text-brand-navy hover:text-brand-gold transition-colors">
                      {w.equipmentDisplayId}
                    </button>
                  </td>
                  <td className="p-6">
                    <span className="text-sm font-bold text-brand-navy">{w.partName}</span>
                  </td>
                  <td className="p-6 text-sm text-brand-muted whitespace-nowrap">{formatDate(w.replacementDate)}</td>
                  <td className="p-6">
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-brand-navy whitespace-nowrap">{formatDate(w.expiryDate)}</span>
                      <span className={cn(
                        "text-[10px] font-bold uppercase tracking-widest",
                        w.status === 'expired' ? "text-status-emergency" : w.status === 'expiring' ? "text-status-pending" : "text-status-completed"
                      )}>
                        {w.daysLeft < 0 ? `Ended ${Math.abs(w.daysLeft)} day${Math.abs(w.daysLeft) === 1 ? '' : 's'} ago` : `${w.daysLeft} day${w.daysLeft === 1 ? '' : 's'} left`}
                      </span>
                    </div>
                  </td>
                  <td className="p-6">
                    <div className="flex items-center gap-2">
                      <div className="size-6 bg-brand-navy/5 rounded-full flex items-center justify-center text-brand-navy">
                        <User size={12} />
                      </div>
                      <span className="text-xs font-bold text-brand-navy">{w.customerName}</span>
                    </div>
                  </td>
                  <td className="p-6">
                    <button onClick={() => navigate(`/billing/invoices/${w.id}`)} className="p-2 text-brand-muted hover:text-brand-gold transition-colors">
                      <ChevronRight size={20} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredWarranties.length > 0 && <Pager {...paged} noun="warranty record" />}
      </AdminCard>
    </div>
  )
}
