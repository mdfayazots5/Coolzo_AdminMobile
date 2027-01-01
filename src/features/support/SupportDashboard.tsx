/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { useNavigate } from "react-router-dom"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart as RePieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  CheckCircle2,
  MessageSquare,
  ShieldAlert,
  Star,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import { AdminCard } from "@/components/shared/Cards"
import { InlineLoader, SectionHeader } from "@/components/shared/Layout"
import { AdminButton } from "@/components/shared/AdminButton"
import { FeedbackAnalytics, SupportTicket, supportRepository } from "@/core/network/support-repository"
import { EmptyState } from "@/features/billing/shared"
import { isTicketDone } from "./sla"
import { cn } from "@/lib/utils"

export default function SupportDashboard() {
  const navigate = useNavigate()
  const [analytics, setAnalytics] = React.useState<FeedbackAnalytics | null>(null)
  const [negativeCount, setNegativeCount] = React.useState(0)
  const [tickets, setTickets] = React.useState<SupportTicket[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  React.useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [ticketList, analyticsData, negativeQueue] = await Promise.all([
          // The same list the ticket queue shows, so the counts cannot disagree with it.
          supportRepository.getTickets({ pageSize: 100 }),
          supportRepository.getFeedbackAnalytics(),
          supportRepository.getNegativeFeedbackQueue(),
        ])
        setTickets(ticketList)
        setAnalytics(analyticsData)
        setNegativeCount(negativeQueue.length)
      } catch (error) {
        console.error(error)
        toast.error("Unable to load support dashboard")
      } finally {
        setIsLoading(false)
      }
    }

    void loadDashboard()
  }, [])

  if (isLoading || !analytics) {
    return <InlineLoader className="h-screen" />
  }

  const openTickets = tickets.filter((ticket) => !isTicketDone(ticket))
  const escalated = openTickets.filter((ticket) => ticket.status === "escalated").length
  const resolved = tickets.length - openTickets.length
  const resolutionRate = tickets.length > 0 ? Math.round((resolved / tickets.length) * 100) : null
  const hasRatings = analytics.technicianRanking.length > 0
  // Reviews with no technician on record are not a person to rank.
  const ranked = analytics.technicianRanking.filter((technician) => technician.technicianName !== "Unassigned")
  const volumeTrend = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, index) => ({
    day,
    count: tickets.filter((ticket) => new Date(ticket.createdAt).getDay() === index).length,
  }))

  const complaintMix = [
    { name: "Open, not escalated", value: openTickets.length - escalated },
    { name: "Escalated", value: escalated },
    { name: "Resolved or closed", value: resolved },
  ]

  const colors = ["#0A192F", "#E63946", "#C9A84C"]

  const agents = [...tickets.reduce((grouped, ticket) => {
    const name = ticket.assignedAgentName || "Unassigned"
    const current = grouped.get(name) ?? { name, total: 0, open: 0 }
    current.total += 1
    current.open += isTicketDone(ticket) ? 0 : 1
    return grouped.set(name, current)
  }, new Map<string, { name: string; total: number; open: number }>()).values()]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Support Dashboard</h1>
          <p className="text-sm text-brand-muted">Support tickets and customer reviews</p>
        </div>
        <div className="flex gap-2">
          <AdminButton onClick={() => navigate("/support/new")}>
            New Ticket
          </AdminButton>
          <AdminButton variant="outline" onClick={() => navigate("/support/tickets")}>
            All Tickets
          </AdminButton>
          <AdminButton variant="outline" onClick={() => navigate("/support/feedback")}>
            Feedback Queue
          </AdminButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Open Tickets" value={openTickets.length} trend="Not yet resolved or closed" icon={<MessageSquare size={20} />} tone="navy" />
        <KpiCard
          label="Tickets Resolved"
          value={resolutionRate === null ? "-" : `${resolutionRate}%`}
          trend={resolved > 0 ? `${resolved} of ${tickets.length} resolved or closed` : "No resolved tickets yet"}
          icon={<CheckCircle2 size={20} />}
          tone={resolutionRate === null ? "navy" : resolutionRate >= 80 ? "green" : resolutionRate >= 50 ? "gold" : "red"}
        />
        <KpiCard label="Escalated" value={escalated} trend={escalated > 0 ? "Needs senior attention" : "Nothing escalated"} icon={<ShieldAlert size={20} />} tone={escalated > 0 ? "red" : "navy"} />
        <KpiCard label="Average Rating" value={hasRatings ? analytics.averageRating.toFixed(1) : "-"} trend={hasRatings ? `${negativeCount} rated 1 or 2 stars` : "No reviews yet"} icon={<Star size={20} />} tone="gold" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <AdminCard className="p-8 xl:col-span-2">
          <SectionHeader title="Tickets by Weekday Raised" icon={<MessageSquare size={18} />} />
          <div className="mt-6 h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volumeTrend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12, fontWeight: 600 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 10, fontWeight: 600 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0A192F" radius={[6, 6, 0, 0]} barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </AdminCard>

        <AdminCard className="p-8">
          <SectionHeader title="Tickets by State" icon={<ShieldAlert size={18} />} />
          {tickets.length === 0 ? (
            <EmptyState className="mt-4" message="No tickets yet." />
          ) : (
          <div className="mt-4 h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RePieChart>
                <Pie data={complaintMix} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={4} dataKey="value">
                  {complaintMix.map((item, index) => (
                    <Cell key={item.name} fill={colors[index % colors.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </RePieChart>
            </ResponsiveContainer>
          </div>
          )}
          <div className="mt-4 space-y-2">
            {complaintMix.map((item, index) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-bold text-brand-navy">
                  <span className="size-2 rounded-full" style={{ backgroundColor: colors[index] }} />
                  {item.name}
                </span>
                <span className="font-bold text-brand-muted">{item.value}</span>
              </div>
            ))}
          </div>
        </AdminCard>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <AdminCard className="p-8">
          <SectionHeader title="Tickets by Agent" icon={<Users size={18} />} />
          <div className="mt-6 space-y-4">
            {agents.length === 0 && <EmptyState message="No tickets yet." />}
            {agents.map((agent) => (
              <div key={agent.name} className="flex items-center justify-between rounded-2xl bg-brand-navy/5 p-4">
                <p className="text-sm font-bold text-brand-navy">{agent.name}</p>
                <p className="text-xs text-brand-muted">
                  {agent.open} open of {agent.total}
                </p>
              </div>
            ))}
          </div>
        </AdminCard>

        <AdminCard className="p-8">
          <SectionHeader title="Technician Review Ranking" icon={<Star size={18} />} />
          <div className="mt-6 space-y-4">
            {ranked.length === 0 && <EmptyState message={hasRatings ? "Reviews are not linked to a technician yet." : "No customer reviews yet."} />}
            {ranked.map((technician) => (
              <div key={technician.technicianName} className="flex items-center justify-between rounded-2xl bg-brand-gold/10 p-4">
                <div>
                  <p className="text-sm font-bold text-brand-navy">{technician.technicianName}</p>
                  <p className="text-[10px] uppercase tracking-widest text-brand-muted">{technician.reviewCount} reviews</p>
                </div>
                <p className="text-sm font-bold text-brand-gold">{technician.rating.toFixed(1)}</p>
              </div>
            ))}
          </div>
        </AdminCard>
      </div>
    </div>
  )
}

function KpiCard({ label, value, trend, icon, tone }: { label: string; value: string | number; trend: string; icon: React.ReactNode; tone: "navy" | "gold" | "green" | "red" }) {
  const tones = {
    navy: "bg-brand-navy text-white",
    gold: "bg-brand-gold text-brand-navy",
    green: "bg-status-completed text-white",
    red: "bg-status-emergency text-white",
  }

  return (
    <AdminCard className={cn("p-6", tones[tone])}>
      <div className="mb-4 flex items-center justify-between">
        <div className="rounded-xl bg-white/10 p-2 text-current">{icon}</div>
      </div>
      <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">{label}</p>
      <p className="mt-1 text-3xl font-bold">{value}</p>
      <p className="mt-2 text-[10px] uppercase tracking-widest opacity-80">{trend}</p>
    </AdminCard>
  )
}
