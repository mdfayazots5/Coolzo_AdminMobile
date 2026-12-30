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
import { cn } from "@/lib/utils"
import { useNavigate } from "react-router-dom"

export default function WarrantyManagement() {
  const navigate = useNavigate();
  const [warranties, setWarranties] = React.useState<WarrantyRecord[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [filter, setFilter] = React.useState<'active' | 'expiring' | 'expired'>('active')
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

  if (isLoading) return <InlineLoader className="h-screen" />;

  const normalized = warranties.map((warranty) => {
    const daysLeft = Math.ceil((new Date(warranty.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    const status = daysLeft < 0 ? 'expired' : daysLeft <= 30 ? 'expiring' : 'active';
    return { ...warranty, status, daysLeft };
  });

  const filteredWarranties = normalized.filter((warranty) => {
    const matchesFilter = warranty.status === filter;
    const matchesSearch = [warranty.equipmentDisplayId, warranty.partName, warranty.customerName]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Warranty Management</h1>
        <p className="text-sm text-brand-muted">Track parts replacement warranties and equipment coverage</p>
      </div>

      {isUnavailable && (
      <div role="status" className="rounded-2xl border border-status-pending/30 bg-status-pending/10 p-4 text-sm font-semibold text-brand-navy">
        The server does not provide a warranty list yet, so there are no records or totals to show.
      </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 bg-brand-navy text-brand-gold rounded-[32px] flex flex-col justify-between">
          <ShieldCheck size={32} className="mb-4 opacity-50" />
          <div>
            <p className="text-3xl font-bold">{isUnavailable ? '—' : normalized.filter((item) => item.status === 'active').length}</p>
            <p className="text-xs font-bold uppercase tracking-widest opacity-60">Active Warranties</p>
          </div>
        </div>
        <div className="p-6 bg-status-pending text-white rounded-[32px] flex flex-col justify-between">
          <Clock size={32} className="mb-4 opacity-50" />
          <div>
            <p className="text-3xl font-bold">{isUnavailable ? '—' : normalized.filter((item) => item.status === 'expiring').length}</p>
            <p className="text-xs font-bold uppercase tracking-widest opacity-60">Expiring Soon</p>
          </div>
        </div>
        <div className="p-6 bg-white border border-border rounded-[32px] flex flex-col justify-between">
          <AlertTriangle size={32} className="mb-4 text-status-emergency opacity-50" />
          <div>
            <p className="text-3xl font-bold text-brand-navy">{isUnavailable ? '—' : normalized.filter((item) => item.status === 'expired').length}</p>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-muted">Expired</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-muted" />
          <input 
            type="text" 
            placeholder="Search by Equipment ID or Part..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-border rounded-2xl text-sm focus:ring-2 focus:ring-brand-gold outline-none transition-all"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <button onClick={() => setFilter('active')} className={cn("px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest", filter === 'active' ? "bg-brand-navy text-brand-gold" : "bg-white text-brand-muted border border-border")}>Active</button>
          <button onClick={() => setFilter('expiring')} className={cn("px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest", filter === 'expiring' ? "bg-brand-navy text-brand-gold" : "bg-white text-brand-muted border border-border")}>Expiring</button>
          <button onClick={() => setFilter('expired')} className={cn("px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest", filter === 'expired' ? "bg-brand-navy text-brand-gold" : "bg-white text-brand-muted border border-border")}>Expired</button>
        </div>
      </div>

      <AdminCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left border-b border-border bg-brand-navy/[0.02]">
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Equipment ID</th>
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Part Replaced</th>
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Replacement Date</th>
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Warranty Expiry</th>
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Technician</th>
                <th className="p-6 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredWarranties.map(w => (
                <tr key={w.id} className="hover:bg-brand-navy/[0.01] transition-colors group">
                  <td className="p-6">
                    <button onClick={() => navigate(`/equipment/${w.equipmentId}`)} className="text-sm font-bold text-brand-navy hover:text-brand-gold transition-colors">
                      {w.equipmentDisplayId}
                    </button>
                  </td>
                  <td className="p-6">
                    <span className="text-sm font-bold text-brand-navy">{w.partName}</span>
                  </td>
                  <td className="p-6 text-sm text-brand-muted">{w.replacementDate}</td>
                  <td className="p-6">
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-brand-navy">{w.expiryDate}</span>
                      <span className={cn(
                        "text-[10px] font-bold uppercase tracking-widest",
                        w.status === 'expired' ? "text-status-emergency" : w.status === 'expiring' ? "text-status-pending" : "text-status-completed"
                      )}>
                        {w.daysLeft < 0 ? `${Math.abs(w.daysLeft)} Days Overdue` : `${w.daysLeft} Days Left`}
                      </span>
                    </div>
                  </td>
                  <td className="p-6">
                    <div className="flex items-center gap-2">
                      <div className="size-6 bg-brand-navy/5 rounded-full flex items-center justify-center text-brand-navy">
                        <User size={12} />
                      </div>
                      <span className="text-xs font-bold text-brand-navy">{w.technicianName}</span>
                    </div>
                  </td>
                  <td className="p-6">
                    <button onClick={() => navigate(`/jobs/${w.srId}`)} className="p-2 text-brand-muted hover:text-brand-gold transition-colors">
                      <ChevronRight size={20} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  )
}
