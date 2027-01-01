/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SupportTicket } from "@/core/network/support-repository"

export const isTicketDone = (ticket: SupportTicket) => ticket.status === "resolved" || ticket.status === "closed"

const span = (milliseconds: number) => {
  const minutes = Math.max(Math.round(milliseconds / 60000), 1)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours} h`
  return `${Math.round(hours / 24)} days`
}

/** "Due in 3 h" or "Overdue by 5 days". Null once the ticket is resolved or closed. */
export function slaState(ticket: SupportTicket, now = Date.now()) {
  if (isTicketDone(ticket)) return null
  const left = new Date(ticket.slaDeadline).getTime() - now
  if (Number.isNaN(left)) return null
  return left >= 0 ? { overdue: false, label: `Due in ${span(left)}` } : { overdue: true, label: `Overdue by ${span(-left)}` }
}
