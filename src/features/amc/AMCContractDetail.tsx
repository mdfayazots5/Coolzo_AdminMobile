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
  FileText, 
  Calendar, 
  User, 
  CreditCard,
  AlertCircle,
} from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn, formatDate } from "@/lib/utils"
import { useParams, useNavigate } from "react-router-dom"
import { money } from "@/features/billing/shared"

export default function AMCContractDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [contract, setContract] = React.useState<AMCContract | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)

  React.useEffect(() => {
    const fetchData = async () => {
      if (!id) return;
      try {
        const c = await amcRepository.getContractById(id);
        if (c) {
          const visits = await amcRepository.getContractVisits(id);
          setContract({ ...c, visits });
        }
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
  }, [id])

  if (isLoading) return <InlineLoader className="h-screen" />;
  if (!contract) return <div className="p-8 text-center">Contract not found</div>;

  const progress = (contract.completedVisits / contract.totalVisits) * 100;

  return (
    <div className="space-y-6">
      <PageHeader
        onBack={() => navigate(-1)}
        title={contract.contractNumber}
        subtitle="Contract Details & Visit Schedule"
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Info & Equipment */}
        <div className="lg:col-span-1 space-y-6">
          <AdminCard className="p-6">
            <SectionHeader title="Contract Identity" icon={<FileText size={18} />} />
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs text-brand-muted font-bold uppercase tracking-widest">Status</span>
                <span className={cn(
                  "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase",
                  contract.status === 'active' ? "bg-status-completed/10 text-status-completed" : "bg-status-pending/10 text-status-pending"
                )}>
                  {contract.status.replace('_', ' ')}
                </span>
              </div>
              <InfoRow label="Plan Type" value={contract.planType.toUpperCase()} />
              <InfoRow label="Customer" value={contract.customerName} />
              <InfoRow label="Start Date" value={formatDate(contract.startDate)} />
              <InfoRow label="End Date" value={formatDate(contract.endDate)} />
              <InfoRow label="Enrolled By" value={contract.enrolledBy} />
              <InfoRow label="Renewal" value={(contract.renewalDisposition || 'pending').replace('_', ' ')} />
            </div>
          </AdminCard>

          <AdminCard className="p-6">
            <SectionHeader title="Contract Fee" icon={<CreditCard size={18} />} />
            <p className="text-xl font-bold text-brand-navy">{money(contract.fee)}</p>
          </AdminCard>
        </div>

        {/* Right Column: Visit Tracker & Schedule */}
        <div className="lg:col-span-2 space-y-6">
          <AdminCard className="p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
              <div>
                <h3 className="text-lg font-bold text-brand-navy mb-1">Visit Progress</h3>
                <p className="text-sm text-brand-muted">Tracking maintenance visits for this contract</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-brand-navy">{contract.totalVisits}</p>
                  <p className="text-[10px] text-brand-muted font-bold uppercase tracking-widest">Total</p>
                </div>
                <div className="size-px h-8 bg-border" />
                <div className="text-center">
                  <p className="text-2xl font-bold text-status-completed">{contract.completedVisits}</p>
                  <p className="text-[10px] text-brand-muted font-bold uppercase tracking-widest">Done</p>
                </div>
                <div className="size-px h-8 bg-border" />
                <div className="text-center">
                  <p className="text-2xl font-bold text-brand-gold">{contract.totalVisits - contract.completedVisits}</p>
                  <p className="text-[10px] text-brand-muted font-bold uppercase tracking-widest">Left</p>
                </div>
              </div>
            </div>

            <div className="h-4 w-full bg-brand-navy/5 rounded-full overflow-hidden mb-8">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                className="h-full bg-brand-gold"
              />
            </div>

            <SectionHeader title="Visit Schedule" icon={<Calendar size={18} />} />
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left border-b border-border">
                    <th className="pb-4 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Visit #</th>
                    <th className="pb-4 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Date & Slot</th>
                    <th className="pb-4 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Technician</th>
                    <th className="pb-4 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {contract.visits.map(visit => (
                    <tr key={visit.id} className="group">
                      <td className="py-4">
                        <span className="text-sm font-bold text-brand-navy">Visit {visit.visitNumber}</span>
                      </td>
                      <td className="py-4">
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-brand-navy">{formatDate(visit.scheduledDate)}</span>
                          <span className="text-[10px] text-brand-muted">{visit.scheduledSlot}</span>
                        </div>
                      </td>
                      <td className="py-4">
                        {visit.assignedTechnicianName ? (
                          <div className="flex items-center gap-2">
                            <div className="size-6 bg-brand-navy/5 rounded-full flex items-center justify-center text-brand-navy">
                              <User size={12} />
                            </div>
                            <span className="text-xs font-bold text-brand-navy">{visit.assignedTechnicianName}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-brand-muted italic">Unassigned</span>
                        )}
                      </td>
                      <td className="py-4">
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase",
                          visit.status === 'completed' ? "bg-status-completed/10 text-status-completed" :
                          visit.status === 'scheduled' || visit.status === 'pending' || visit.status === 'rescheduled'
                            ? "bg-brand-navy/5 text-brand-navy"
                            : "bg-status-emergency/10 text-status-emergency"
                        )}>
                          {visit.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminCard>

          {contract.status === 'expiring_soon' && (
            <AdminCard className="p-8 bg-status-pending/5 border-2 border-status-pending/20">
              <div className="flex items-center gap-4 mb-6">
                <div className="size-12 bg-status-pending text-white rounded-2xl flex items-center justify-center">
                  <AlertCircle size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-brand-navy">Contract Expiring Soon</h3>
                  <p className="text-sm text-brand-muted">This contract ends on {formatDate(contract.endDate)}.</p>
                </div>
              </div>
              <AdminButton onClick={() => navigate(`/amc/enroll?renew=${contract.id}`)}>Renew contract</AdminButton>
            </AdminCard>
          )}
        </div>
      </div>
    </div>
  )
}

function InfoRow({ label, value }: { label: string, value: string }) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-xs text-brand-muted font-bold uppercase tracking-widest">{label}</span>
      <span className="text-sm font-bold text-brand-navy">{value}</span>
    </div>
  )
}
