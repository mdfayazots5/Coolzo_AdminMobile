/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { motion } from "motion/react"
import { AdminCard } from "@/components/shared/Cards"
import { SectionHeader, InlineLoader } from "@/components/shared/Layout"
import { jobReportRepository } from "@/core/network/job-report-repository"
import { 
  TrendingUp, 
  Users, 
  Camera, 
  CheckCircle2, 
  AlertCircle,
  Star,
  ArrowUpRight,
  ArrowDownRight
} from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/features/billing/shared"

export default function ReportQualityDashboard() {
  const [metrics, setMetrics] = React.useState<any>(null)
  const [isLoading, setIsLoading] = React.useState(true)

  React.useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const data = await jobReportRepository.getQualityMetrics();
        setMetrics(data);
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchMetrics();
  }, [])

  if (isLoading) return <InlineLoader className="h-screen" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Report Quality Dashboard</h1>
        <p className="text-sm text-brand-muted">How complete the technicians' job reports are</p>
      </div>

      {!metrics ? (
        <AdminCard className="p-6"><p className="text-sm text-brand-navy">The quality figures could not be loaded.</p></AdminCard>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard label="Reports" value={metrics.reportCount} icon={<Star size={20} />} />
            <StatCard label="Checklist Completion" value={metrics.avgChecklistCompletion > 0 ? `${metrics.avgChecklistCompletion}%` : "-"} icon={<CheckCircle2 size={20} />} />
            <StatCard label="Avg Photo Count" value={metrics.avgPhotoCount} icon={<Camera size={20} />} />
            <StatCard label="Signed by Customer" value={`${metrics.signatureRate}%`} icon={<CheckCircle2 size={20} />} />
          </div>

          <AdminCard className="p-8">
            <SectionHeader title="Technician Quality Score" icon={<Users size={18} />} />
            <div className="space-y-6 mt-4">
              {metrics.technicianPerformance.length === 0 && <EmptyState message="No technician reports yet." />}
              {metrics.technicianPerformance.map((tech: any) => (
                <div key={tech.name} className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-brand-navy">{tech.name}</span>
                    <span className="text-xs font-bold text-brand-navy">{tech.score > 0 ? tech.score : "Not scored"}</span>
                  </div>
                  <div className="h-2 w-full bg-brand-navy/5 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-gold" style={{ width: `${tech.score}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </AdminCard>
        </>
      )}
    </div>
  )
}

function StatCard({ label, value, icon }: any) {
  return (
    <AdminCard className="p-6">
      <div className="size-10 mb-4 bg-brand-navy/5 text-brand-navy rounded-xl flex items-center justify-center">{icon}</div>
      <p className="text-2xl font-bold text-brand-navy mb-1">{value}</p>
      <p className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">{label}</p>
    </AdminCard>
  )
}
