/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { cn } from "@/lib/utils"
import { cva, type VariantProps } from "class-variance-authority"

const badgeVariants = cva(
  "inline-flex items-center rounded-[4px] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      status: {
        pending: "bg-status-pending/10 text-status-pending border border-status-pending/20",
        assigned: "bg-status-assigned/10 text-status-assigned border border-status-assigned/20",
        progress: "bg-status-progress/10 text-status-progress border border-status-progress/20",
        completed: "bg-status-completed/10 text-status-completed border border-status-completed/20",
        closed: "bg-status-closed/10 text-status-closed border border-status-closed/20",
        cancelled: "bg-status-cancelled/10 text-status-cancelled border border-status-cancelled/20",
        urgent: "bg-status-urgent/10 text-status-urgent border border-status-urgent/20",
        emergency: "bg-status-emergency/10 text-status-emergency border border-status-emergency/20",
      },
    },
  }
)

type StatusTone = NonNullable<VariantProps<typeof badgeVariants>["status"]>

// Record statuses that are not tone names themselves. Anything unknown is shown grey.
const statusTones: Record<string, StatusTone> = {
  processing: "progress",
  inprogress: "progress",
  onsite: "progress",
  enroute: "progress",
  confirmed: "completed",
  approved: "completed",
  paid: "completed",
  active: "completed",
  resolved: "completed",
  instock: "completed",
  lowstock: "urgent",
  overdue: "emergency",
  outofstock: "emergency",
  rejected: "emergency",
  created: "pending",
  new: "pending",
  open: "pending",
  submitted: "pending",
  partiallypaid: "pending",
  unpaid: "urgent",
  scheduled: "assigned",
  arrived: "progress",
  reached: "progress",
  workstarted: "progress",
  workinprogress: "progress",
  onjob: "assigned",
  available: "completed",
  offduty: "closed",
}

const toneFor = (status: string): StatusTone => {
  const key = status.toLowerCase().replace(/[^a-z]/g, "")
  return statusTones[key] ?? (key in badgeToneNames ? (key as StatusTone) : "closed")
}

const badgeToneNames = { pending: 1, assigned: 1, progress: 1, completed: 1, closed: 1, cancelled: 1, urgent: 1, emergency: 1 }

export interface StatusBadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  status?: StatusTone | (string & {}) | null
  icon?: React.ReactNode
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ className, status, icon, children, ...props }) => {
  return (
    <div className={cn(badgeVariants({ status: status ? toneFor(status) : undefined }), "shrink-0 whitespace-nowrap", className)} {...props}>
      {icon && <span className="mr-1">{icon}</span>}
      {children || (status ? status.replace(/[-_]/g, ' ') : '')}
    </div>
  )
}

export interface RoleBadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  role?: string | null
  label?: string
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({ className, role, label, ...props }) => {
  const text = label || role?.replace(/_/g, " ") || "";

  // One neutral badge for every role: the name carries the meaning, not the colour.
  return (
    <div className={cn("inline-flex items-center rounded-full border border-brand-navy/20 bg-brand-navy/10 px-2.5 py-0.5 text-xs font-semibold text-brand-navy whitespace-nowrap", className)} {...props}>
      {text}
    </div>
  )
}
