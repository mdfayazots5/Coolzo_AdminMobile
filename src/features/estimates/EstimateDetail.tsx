/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { AdminCard } from "@/components/shared/Cards"
import { SectionHeader, InlineLoader } from "@/components/shared/Layout"
import { estimateRepository, Estimate } from "@/core/network/estimate-repository"
import { 
  FileText, 
  ChevronLeft, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  ArrowRight,
  MessageSquare,
  AlertCircle,
  ShieldCheck,
  Send
} from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn, formatDate, formatDateTime } from "@/lib/utils"
import { useParams, useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { EmptyState, money } from "@/features/billing/shared"

export default function EstimateDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [estimate, setEstimate] = React.useState<Estimate | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [reviewReason, setReviewReason] = React.useState("")

  React.useEffect(() => {
    const fetchEstimate = async () => {
      if (!id) return;
      try {
        const data = await estimateRepository.getEstimateById(id);
        if (data) setEstimate(data);
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchEstimate();
  }, [id])

  const handleStatusUpdate = async (status: 'approved' | 'rejected') => {
    if (!estimate) return;
    try {
      await estimateRepository.updateEstimateStatus(estimate.id, status, reviewReason);
      toast.success(`Estimate ${status === 'approved' ? 'Approved' : 'Rejected'}`);
      const updated = await estimateRepository.getEstimateById(estimate.id);
      setEstimate(updated);
    } catch (error) {
      toast.error("Failed to update status");
    }
  }

  if (isLoading) return <InlineLoader className="h-screen" />;
  if (!estimate) return <div className="p-8 text-center">Estimate not found</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-brand-navy/5 rounded-xl transition-colors">
            <ChevronLeft size={20} className="text-brand-navy" />
          </button>
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h1 className="text-2xl font-bold text-brand-navy">{estimate.estimateNumber}</h1>
            <p className="text-sm text-brand-muted">Service request {estimate.srNumber}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {estimate.status === 'pending' && (
            <AdminButton variant="outline" onClick={() => handleStatusUpdate('rejected')}>Reject</AdminButton>
          )}
          {estimate.status === 'pending' && (
            <AdminButton onClick={() => handleStatusUpdate('approved')}>Approve for Customer</AdminButton>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Info & Summary */}
        <div className="lg:col-span-1 space-y-6">
          <AdminCard className="p-6">
            <SectionHeader title="Estimate Context" icon={<FileText size={18} />} />
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs text-brand-muted font-bold uppercase tracking-widest">Status</span>
                <StatusBadge status={estimate.status} />
              </div>
              <InfoRow label="Customer" value={estimate.customerName} />
              <InfoRow label="Technician" value={estimate.technicianName || "Not recorded"} />
              <InfoRow label="Created On" value={formatDate(estimate.createdAt)} />
              {estimate.expiryAt ? <InfoRow label="Expires On" value={formatDate(estimate.expiryAt)} /> : null}
              <InfoRow label="Customer Response" value={estimate.status === 'approved' ? 'Approved by customer' : estimate.status === 'rejected' ? 'Rejected by customer' : 'Waiting for customer'} />
              {estimate.requiresCorporateApproval ? <InfoRow label="Approval Chain" value="Corporate Threshold" /> : null}
              {estimate.respondedAt && (
                <InfoRow label="Responded On" value={formatDate(estimate.respondedAt)} />
              )}
            </div>
          </AdminCard>

          <AdminCard className="p-6 bg-brand-navy text-brand-gold">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-white">
              <ShieldCheck size={18} /> Totals
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs">Subtotal</span>
                <span className="text-sm font-bold">{money(estimate.subtotal)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs">Tax</span>
                <span className="text-sm font-bold">{money(estimate.tax)}</span>
              </div>
              <div className="h-px bg-brand-gold/20" />
              <div className="flex justify-between items-center">
                <span className="text-sm font-bold">Total Amount</span>
                <span className="text-2xl font-bold">{money(estimate.total)}</span>
              </div>
            </div>
          </AdminCard>

          {estimate.status === 'pending' && (
          <AdminCard className="p-6">
            <SectionHeader title="Approval Controls" icon={<MessageSquare size={18} />} />
            <textarea
              className="mt-4 h-28 w-full rounded-2xl border border-border bg-brand-navy/5 p-4 text-sm outline-none transition-all focus:border-brand-gold"
              placeholder="Reason for approval or rejection"
              value={reviewReason}
              onChange={(event) => setReviewReason(event.target.value)}
            />
          </AdminCard>
          )}

          {estimate.workOrderId && (
            <AdminCard className="p-6 border-2 border-status-completed/20 bg-status-completed/5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-brand-navy">Work Order Generated</h3>
                <CheckCircle2 size={18} className="text-status-completed" />
              </div>
              <AdminButton 
                variant="outline" 
                className="w-full" 
                onClick={() => navigate(`/work-orders/${estimate.workOrderId}`)}
              >
                View Work Order <ArrowRight size={14} className="ml-2" />
              </AdminButton>
            </AdminCard>
          )}
        </div>

        {/* Right Column: Line Items */}
        <div className="lg:col-span-2 space-y-6">
          <AdminCard className="p-8">
            <SectionHeader title="Scope of Work & Parts" icon={<FileText size={18} />} />
            <ul className="divide-y divide-border sm:hidden">
              {estimate.lineItems.map(item => (
                <li key={item.id} className="py-3">
                  <p className="text-sm font-bold text-brand-navy">{item.description}</p>
                  <div className="mt-1 flex items-center justify-between gap-3 text-sm">
                    <span className="text-brand-muted">{item.quantity} x {money(item.unitPrice)}</span>
                    <span className="font-bold text-brand-navy">{money(item.total)}</span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full">
                <thead>
                  <tr className="text-left border-b border-border">
                    <th className="pb-4 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Description</th>
                    <th className="pb-4 text-[10px] font-bold text-brand-muted uppercase tracking-widest">Type</th>
                    <th className="pb-4 text-[10px] font-bold text-brand-muted uppercase tracking-widest text-center">Qty</th>
                    <th className="pb-4 text-[10px] font-bold text-brand-muted uppercase tracking-widest text-right">Unit Price</th>
                    <th className="pb-4 text-[10px] font-bold text-brand-muted uppercase tracking-widest text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {estimate.lineItems.map(item => (
                    <tr key={item.id}>
                      <td className="py-4">
                        <span className="text-sm font-bold text-brand-navy">{item.description}</span>
                      </td>
                      <td className="py-4">
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[8px] font-bold uppercase",
                          item.type === 'part' ? "bg-brand-gold/10 text-brand-gold" : "bg-brand-navy/5 text-brand-navy"
                        )}>
                          {item.type === 'labor' ? 'labour' : item.type}
                        </span>
                      </td>
                      <td className="py-4 text-center">
                        <span className="text-sm text-brand-navy">{item.quantity}</span>
                      </td>
                      <td className="py-4 text-right">
                        <span className="text-sm text-brand-muted">{money(item.unitPrice)}</span>
                      </td>
                      <td className="py-4 text-right">
                        <span className="text-sm font-bold text-brand-navy">{money(item.total)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminCard>

          <AdminCard className="p-8">
            <SectionHeader title="Approval Timeline" icon={<Clock size={18} />} />
            {!estimate.approvalHistory?.length ? (
              <EmptyState message="No approval steps recorded." />
            ) : (
            <div className="space-y-6 relative before:absolute before:inset-0 before:ml-4 before:-translate-x-px before:h-full before:w-0.5 before:bg-border">
              {(estimate.approvalHistory || []).map((event) => (
                <TimelineItem
                  key={event.id}
                  title={formatApprovalAction(event.action)}
                  time={formatDateTime(event.timestamp)}
                  desc={event.note || `Handled by ${event.actorName}.`}
                  active
                  status={event.action === 'rejected' ? 'rejected' : event.action === 'override_approved' || event.action === 'approved' ? 'approved' : undefined}
                />
              ))}
            </div>
            )}
          </AdminCard>
        </div>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const config: any = {
    pending: { icon: <Clock size={12} />, class: "bg-status-pending/10 text-status-pending", label: "Pending" },
    approved: { icon: <CheckCircle2 size={12} />, class: "bg-status-completed/10 text-status-completed", label: "Approved" },
    rejected: { icon: <XCircle size={12} />, class: "bg-status-emergency/10 text-status-emergency", label: "Rejected" },
    expired: { icon: <AlertCircle size={12} />, class: "bg-brand-muted/10 text-brand-muted", label: "Expired" }
  };
  const c = config[status];
  return (
    <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold uppercase flex items-center gap-1", c.class)}>
      {c.icon} {c.label}
    </span>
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

function TimelineItem({ title, time, desc, active, status }: any) {
  return (
    <div className="relative pl-10">
      <div className={cn(
        "absolute left-0 size-8 rounded-full border-4 border-white flex items-center justify-center z-10",
        active ? (status === 'rejected' ? "bg-status-emergency" : "bg-status-completed") : "bg-border"
      )}>
        {status === 'rejected' ? <XCircle size={12} className="text-white" /> : <CheckCircle2 size={12} className="text-white" />}
      </div>
      <div>
        <div className="flex items-center gap-3 mb-1">
          <h4 className="text-sm font-bold text-brand-navy">{title}</h4>
          <span className="text-[10px] text-brand-muted">{time}</span>
        </div>
        <p className="text-xs text-brand-muted">{desc}</p>
      </div>
    </div>
  )
}

function formatApprovalAction(action: string) {
  switch (action) {
    case 'override_approved':
      return 'Admin Override Approval';
    case 'resent':
      return 'Estimate Resent';
    case 'sent':
      return 'Sent to Customer';
    case 'created':
      return 'Estimate Created';
    case 'approved':
      return 'Customer Approved';
    case 'rejected':
      return 'Customer Rejected';
    default:
      return action;
  }
}
