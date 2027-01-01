/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { AdminCard } from "@/components/shared/Cards"
import { SectionHeader, InlineLoader } from "@/components/shared/Layout"
import { jobReportRepository, JobReport } from "@/core/network/job-report-repository"
import { 
  ChevronLeft, 
  CheckCircle2, 
  User, 
  Camera,
  Star,
  MessageSquare,
  AlertCircle,
  Check,
  X,
  Wrench
} from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn, formatDateTime } from "@/lib/utils"
import { useParams, useNavigate } from "react-router-dom"
import { actorName, EmptyState, money, Req } from "@/features/billing/shared"
import { useRBAC } from "@/core/auth/RBACProvider"
import { getApiErrorMessage } from "@/core/network/api-error"
import { toast } from "sonner"
import { UserRole } from "@/store/auth-store"

export default function JobReportDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [report, setReport] = React.useState<JobReport | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [reason, setReason] = React.useState("")
  const [busy, setBusy] = React.useState("")
  const { allows, effectiveRole } = useRBAC()
  const canReview = allows("serviceRequest.update") && effectiveRole !== UserRole.TECHNICIAN && effectiveRole !== UserRole.HELPER

  const review = async (status: 'approved' | 'flagged') => {
    if (!id) return
    setBusy(status)
    try {
      await jobReportRepository.reviewJobReport(id, status, reason.trim())
      setReason("")
      toast.success(status === 'approved' ? "Report approved" : "Report flagged")
      const data = await jobReportRepository.getJobReportById(id)
      if (data) setReport(data)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "The review could not be saved"))
    } finally {
      setBusy("")
    }
  }

  React.useEffect(() => {
    const fetchReport = async () => {
      if (!id) return;
      try {
        const data = await jobReportRepository.getJobReportById(id);
        if (data) setReport(data);
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchReport();
  }, [id])

  if (isLoading) return <InlineLoader className="h-screen" />;
  if (!report) return <div className="p-8 text-center">Report not found</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-brand-navy/5 rounded-xl transition-colors">
            <ChevronLeft size={20} className="text-brand-navy" />
          </button>
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h1 className="text-2xl font-bold text-brand-navy">Job Report</h1>
            <p className="text-sm text-brand-muted">{report.srNumber} • {report.technicianName}, {formatDateTime(report.submissionTime)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Summary & Review */}
        <div className="lg:col-span-1 space-y-6">
          <AdminCard className="p-6 space-y-4">
            <SectionHeader title="Review" icon={<CheckCircle2 size={18} />} />
            <ReviewBadge status={report.status} />
            {canReview && (
              <>
                <label className="block">
                  <span className="mb-1 block text-xs text-brand-muted">
                    Note (required to flag<Req />)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={512}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    className="w-full rounded-2xl bg-brand-navy/5 p-3 text-sm outline-none focus:ring-2 focus:ring-brand-gold"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <AdminButton disabled={report.status === 'approved' || Boolean(busy)} isLoading={busy === 'approved'} onClick={() => void review('approved')}>
                    Approve
                  </AdminButton>
                  <AdminButton variant="secondary" disabled={!reason.trim() || Boolean(busy)} isLoading={busy === 'flagged'} onClick={() => void review('flagged')}>
                    Flag
                  </AdminButton>
                </div>
              </>
            )}
            {(report.reviewHistory?.length ?? 0) > 0 && (
              <ul className="divide-y divide-border">
                {report.reviewHistory!.map((entry) => (
                  <li key={entry.reviewedOnUtc} className="py-2">
                    <p className="text-sm font-bold capitalize text-brand-navy">{entry.status}</p>
                    {entry.reason && <p className="text-xs text-brand-navy [overflow-wrap:anywhere]">{entry.reason}</p>}
                    <p className="text-xs text-brand-muted">
                      {actorName(entry.reviewedBy)} • {formatDateTime(entry.reviewedOnUtc)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>

          <AdminCard className="p-6">
            <SectionHeader title="Quality Score" icon={<Star size={18} />} />
            {report.qualityScore > 0 ? (
              <div className="flex flex-col items-center justify-center py-8">
                <span className="text-4xl font-bold text-brand-navy">{report.qualityScore}</span>
                <span className="text-xs text-brand-muted">out of 100</span>
              </div>
            ) : (
              <p className="py-4 text-center text-sm text-brand-muted">Not scored</p>
            )}
          </AdminCard>


          <AdminCard className="p-6">
            <SectionHeader title="Parts Used" icon={<Wrench size={18} />} />
            <div className="space-y-3">
              {report.partsUsed.map((part, i) => (
                <div key={i} className="flex justify-between items-center p-3 bg-brand-navy/5 rounded-xl">
                  <div>
                    <p className="text-sm font-bold text-brand-navy">{part.name}</p>
                    <p className="text-[10px] text-brand-muted uppercase tracking-widest">Qty: {part.qty}</p>
                  </div>
                  <span className="text-sm font-bold text-brand-navy">{money(part.cost)}</span>
                </div>
              ))}
              {report.partsUsed.length === 0 && (
                <p className="text-xs text-brand-muted italic text-center py-4">No parts used in this job.</p>
              )}
            </div>
          </AdminCard>
        </div>

        {/* Right Column: Checklist & Photos */}
        <div className="lg:col-span-2 space-y-6">
          <AdminCard className="p-8">
            <SectionHeader title="Service Checklist" icon={<CheckCircle2 size={18} />} />
            {report.checklist.length === 0 && <EmptyState message="No checklist recorded for this job." />}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.checklist.map((item, i) => (
                <div key={i} className="flex items-center gap-4 p-4 bg-brand-navy/5 rounded-2xl">
                  <div className={cn(
                    "size-6 rounded-full flex items-center justify-center",
                    item.status === 'completed' ? "bg-status-completed text-white" : "bg-brand-muted text-white"
                  )}>
                    {item.status === 'completed' ? <Check size={14} /> : <X size={14} />}
                  </div>
                  <span className="text-sm font-bold text-brand-navy">{item.task}</span>
                </div>
              ))}
            </div>
          </AdminCard>

          <AdminCard className="p-8">
            <SectionHeader title="Photo Documentation" icon={<Camera size={18} />} />
            {report.photos.length === 0 && <EmptyState message="No photos attached." />}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {report.photos.map((photo, i) => (
                <figure key={i}>
                  <div className="aspect-square overflow-hidden rounded-2xl bg-brand-navy/5">
                    <ReportImage src={photo.url} alt={photo.caption || `${photo.type} photo`} className="size-full object-cover" fallback="Photo could not be loaded" />
                  </div>
                  <figcaption className="mt-2 text-xs text-brand-navy">
                    <span className="font-bold capitalize">{photo.type}</span>
                    {photo.caption ? ` - ${photo.caption}` : ""}
                  </figcaption>
                </figure>
              ))}
            </div>
          </AdminCard>

          <AdminCard className="p-8">
            <SectionHeader title="Technician Observations" icon={<MessageSquare size={18} />} />
            <div className="p-6 bg-brand-navy/5 rounded-3xl border border-brand-navy/10">
              <p className="text-sm text-brand-navy leading-relaxed">{report.observations || "No observations recorded."}</p>
            </div>
          </AdminCard>

          <div className="flex flex-col md:flex-row gap-6">
            <AdminCard className="flex-1 p-6">
              <SectionHeader title="Customer Signature" icon={<User size={18} />} />
              <div className="aspect-video bg-white border border-border rounded-2xl flex items-center justify-center">
                {report.customerSignature ? (
                  <ReportImage src={report.customerSignature} alt="Customer signature" className="max-h-full" fallback="Signature could not be loaded" />
                ) : (
                  <p className="text-sm text-brand-muted">No signature captured</p>
                )}
              </div>
            </AdminCard>
            <AdminCard className="flex-1 p-6">
              <SectionHeader title="Customer Feedback" icon={<Star size={18} />} />
              <div className="flex flex-col items-center justify-center h-full py-4">
                <div className="flex gap-1 mb-2">
                  {[1, 2, 3, 4, 5].map(s => (
                    <Star key={s} size={24} className={cn(s <= (report.customerRating || 0) ? "text-brand-gold fill-brand-gold" : "text-brand-muted")} />
                  ))}
                </div>
                <p className="text-sm font-bold text-brand-navy">{report.customerRating ? `${report.customerRating} / 5 Rating` : 'No rating given yet'}</p>
              </div>
            </AdminCard>
          </div>
        </div>
      </div>
    </div>
  )
}

export function ReviewBadge({ status }: { status: JobReport['status'] }) {
  const label = status === 'approved' ? "Approved" : status === 'flagged' ? "Flagged" : "Waiting for review"
  return (
    <span
      className={cn(
        "inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-widest",
        status === 'approved' ? "bg-status-completed/10 text-status-completed" : status === 'flagged' ? "bg-status-emergency/10 text-status-emergency" : "bg-brand-navy/5 text-brand-navy",
      )}
    >
      {label}
    </span>
  )
}

/** An image that says so when it cannot be shown, instead of a broken icon. */
function ReportImage({ src, alt, className, fallback }: { src: string; alt: string; className: string; fallback: string }) {
  const [failed, setFailed] = React.useState(false)
  if (failed || !src) {
    return <div className="flex size-full items-center justify-center p-3 text-center text-xs text-brand-muted">{fallback}</div>
  }
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />
}

function QualityMetric({ label, value, pass }: { label: string, value: string, pass: boolean }) {
  return (
    <div className="flex justify-between items-center text-xs">
      <span className="text-brand-muted font-bold uppercase tracking-widest">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-brand-navy font-bold">{value}</span>
        {pass ? <CheckCircle2 size={14} className="text-status-completed" /> : <AlertCircle size={14} className="text-status-emergency" />}
      </div>
    </div>
  )
}
