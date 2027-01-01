/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { motion } from "motion/react"
import { AdminCard } from "@/components/shared/Cards"
import { InlineLoader } from "@/components/shared/Layout"
import { jobReportRepository, JobReport } from "@/core/network/job-report-repository"
import { 
  ClipboardCheck, 
  Search, 
  Filter, 
  ChevronRight,
  User,
  Camera,
  Star
} from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn, formatDateTime } from "@/lib/utils"
import { useNavigate } from "react-router-dom"
import { ReviewBadge } from "./JobReportDetail"
import { Pager, usePaged } from "@/features/billing/shared"

export default function JobReportQueue() {
  const navigate = useNavigate();
  const [reports, setReports] = React.useState<JobReport[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [searchTerm, setSearchTerm] = React.useState("")

  React.useEffect(() => {
    const fetchReports = async () => {
      try {
        const data = await jobReportRepository.getJobReports({});
        setReports(data);
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchReports();
  }, [])

  const filteredReports = reports.filter((report) => {
    return [report.srNumber, report.technicianName, report.serviceType]
      .some((value) => value.toLowerCase().includes(searchTerm.toLowerCase()));
  });

  const paged = usePaged<JobReport>(filteredReports, 10);

  if (isLoading) return <InlineLoader className="h-screen" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Job Reports Queue</h1>
          <p className="text-sm text-brand-muted">Service reports submitted by technicians</p>
        </div>
        <div className="flex gap-2">
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-muted" />
          <input 
            type="text" 
            placeholder="Search by service request, technician or service..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-border rounded-2xl text-sm focus:ring-2 focus:ring-brand-gold outline-none transition-all"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {paged.pageItems.map((report, idx) => (
          <motion.div
            key={report.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
          >
            <ReportCard report={report} onClick={() => navigate(`/job-reports/${report.id}`)} />
          </motion.div>
        ))}
        {filteredReports.length === 0 && (
          <div className="text-center py-20 bg-white rounded-[40px] border border-dashed border-border">
            <ClipboardCheck size={48} className="mx-auto text-brand-muted mb-4 opacity-20" />
            <p className="text-brand-muted">{reports.length === 0 ? "No job reports submitted yet." : "No reports match this search."}</p>
          </div>
        )}
        {filteredReports.length > 0 && <Pager {...paged} noun="report" />}
      </div>
    </div>
  )
}

function ReportCard({ report, onClick }: { report: JobReport, onClick: () => void }) {
  return (
    <AdminCard 
      onClick={onClick}
      className="p-6 hover:shadow-xl transition-all cursor-pointer group"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="hidden size-12 rounded-2xl sm:flex items-center justify-center shrink-0 bg-brand-navy/5 text-brand-navy">
            <ClipboardCheck size={24} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1">
              <h3 className="whitespace-nowrap text-sm font-bold text-brand-navy sm:text-base">{report.srNumber}</h3>
              <ReviewBadge status={report.status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-brand-muted">
              <span className="font-bold text-brand-navy">{report.serviceType}</span>
              <span className="size-1 bg-border rounded-full" />
              <span>Submitted {formatDateTime(report.submissionTime)}</span>
            </div>
          </div>
        </div>

        <div className="flex-1 max-w-xs">
          <div className="flex items-center gap-3">
            <div className="size-8 bg-brand-navy/5 rounded-full flex items-center justify-center text-brand-navy">
              <User size={14} />
            </div>
            <div>
              <p className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">Technician</p>
              <p className="text-xs font-bold text-brand-navy">{report.technicianName}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-8">
          <div className="flex items-center gap-4">
            <div className="text-center">
              <div className="flex items-center gap-1 text-brand-navy font-bold">
                <Camera size={14} className="text-brand-muted" />
                <span>{report.photos.length}</span>
              </div>
              <p className="text-[8px] text-brand-muted font-bold uppercase tracking-widest">Photos</p>
            </div>
            <div className="size-px h-8 bg-border" />
            <div className="text-center">
              <div className="flex items-center gap-1 text-brand-navy font-bold">
                <Star size={14} className="text-brand-gold" />
                <span>{report.qualityScore > 0 ? report.qualityScore : "-"}</span>
              </div>
              <p className="text-[8px] text-brand-muted font-bold uppercase tracking-widest">{report.qualityScore > 0 ? "Score" : "Not scored"}</p>
            </div>
          </div>
          <ChevronRight size={20} className="text-brand-gold group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
    </AdminCard>
  )
}

function BarChart3({ size }: { size: number }) {
  return <div className="size-5 bg-brand-navy/5 rounded flex items-end gap-0.5 p-1">
    <div className="w-1 h-2 bg-brand-navy/40 rounded-full" />
    <div className="w-1 h-3 bg-brand-navy/60 rounded-full" />
    <div className="w-1 h-1.5 bg-brand-navy/30 rounded-full" />
  </div>
}
