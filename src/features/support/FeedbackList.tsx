/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { useNavigate } from "react-router-dom"
import { AlertCircle, ChevronRight, Search, Star } from "lucide-react"
import { motion } from "motion/react"
import { AdminCard } from "@/components/shared/Cards"
import { AdminButton } from "@/components/shared/AdminButton"
import { InlineLoader } from "@/components/shared/Layout"
import { Feedback, supportRepository } from "@/core/network/support-repository"
import { cn } from "@/lib/utils"
import { useBookingNumbers } from "./bookingNumbers"
import { EmptyState } from "@/features/billing/shared"

export default function FeedbackList() {
  const navigate = useNavigate()
  const [feedbacks, setFeedbacks] = React.useState<Feedback[]>([])
  const [followUpOnly, setFollowUpOnly] = React.useState(false)
  const bookingNumber = useBookingNumbers()
  const [isLoading, setIsLoading] = React.useState(true)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [lowestFirst, setLowestFirst] = React.useState(true)

  React.useEffect(() => {
    const loadFeedback = async () => {
      try {
        setFeedbacks(await supportRepository.getFeedback({}))
      } finally {
        setIsLoading(false)
      }
    }

    void loadFeedback()
  }, [])

  const followUpCount = feedbacks.filter((feedback) => feedback.isNegative).length

  const filtered = [...feedbacks]
    .filter((feedback) => !followUpOnly || feedback.isNegative)
    .filter((feedback) => {
      const query = searchQuery.trim().toLowerCase()
      if (!query) {
        return true
      }
      return (
        feedback.customerName.toLowerCase().includes(query) ||
        feedback.technicianName.toLowerCase().includes(query) ||
        bookingNumber(feedback.id, feedback.srNumber).toLowerCase().includes(query)
      )
    })
    .sort((left, right) => (lowestFirst ? left.rating - right.rating : right.rating - left.rating))

  if (isLoading) {
    return <InlineLoader className="h-screen" />
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Customer Feedback</h1>
          <p className="text-sm text-brand-muted">Customer reviews and replies</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by customer or booking number..."
              className="w-full rounded-2xl border border-border bg-white py-3 pl-12 pr-4 text-sm outline-none transition-all focus:ring-2 focus:ring-brand-gold"
            />
          </div>
          <AdminButton variant={followUpOnly ? "primary" : "outline"} aria-pressed={followUpOnly} icon={<AlertCircle size={18} />} onClick={() => setFollowUpOnly((current) => !current)}>
            Needs follow-up ({followUpCount})
          </AdminButton>
          <label className="flex items-center gap-2 text-xs font-bold text-brand-muted">
            Sort
            <select
              value={lowestFirst ? "low" : "high"}
              onChange={(event) => setLowestFirst(event.target.value === "low")}
              className="h-10 rounded-[8px] border border-border bg-white px-3 text-sm text-brand-navy"
            >
              <option value="low">Lowest rating first</option>
              <option value="high">Highest rating first</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {filtered.length === 0 && <EmptyState message={feedbacks.length === 0 ? "No customer reviews yet." : "No reviews match this search or filter."} />}
          {filtered.map((feedback, index) => (
            <motion.div key={feedback.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.03 }}>
              <FeedbackCard feedback={feedback} bookingNumber={bookingNumber(feedback.id, feedback.srNumber)} onClick={() => navigate(`/support/feedback/${feedback.id}`)} />
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}

function FeedbackCard({ feedback, bookingNumber, onClick }: { feedback: Feedback; bookingNumber: string; onClick: () => void }) {
  return (
    <AdminCard onClick={onClick} className={cn("cursor-pointer p-6 transition-all hover:shadow-xl", feedback.isNegative && "border-l-4 border-l-status-emergency")}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <div className={cn("flex size-12 items-center justify-center rounded-2xl", feedback.isNegative ? "bg-status-emergency/10 text-status-emergency" : "bg-status-completed/10 text-status-completed")}>
            <Star size={22} className={feedback.rating >= 4 ? "fill-current" : ""} />
          </div>
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <div className="flex gap-0.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star key={star} size={12} className={cn(star <= feedback.rating ? "fill-brand-gold text-brand-gold" : "text-border")} />
                ))}
              </div>
              <span className="text-sm font-bold text-brand-navy">{bookingNumber}</span>
            </div>
            <p className="text-sm italic text-brand-navy">"{feedback.reviewText}"</p>
            <p className="mt-2 text-xs text-brand-muted">{feedback.customerName}{feedback.technicianName !== "Unassigned" ? ` • ${feedback.technicianName}` : ""}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-[10px] font-bold uppercase tracking-widest text-brand-muted">{feedback.status}</span>
          <ChevronRight size={20} className="text-brand-gold" />
        </div>
      </div>
    </AdminCard>
  )
}
