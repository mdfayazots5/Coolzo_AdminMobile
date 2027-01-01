/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getApiErrorMessage } from "@/core/network/api-error"
import * as React from "react"
import { useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"
import {
  ExternalLink,
  MessageSquare,
  Send,
  ShieldAlert,
  User,
} from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { PageHeader } from "@/components/shared/PageHeader"
import { AdminButton } from "@/components/shared/AdminButton"
import { InlineLoader, SectionHeader } from "@/components/shared/Layout"
import { SupportTicket, TicketStatus, supportRepository } from "@/core/network/support-repository"
import { cn, formatDateTime } from "@/lib/utils"
import { userRepository, User as StaffUser } from "@/core/network/user-repository"
import { apiClient } from "@/core/network/api-client"
import { slaState } from "./sla"

export default function TicketDetailScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [ticket, setTicket] = React.useState<SupportTicket | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [replyText, setReplyText] = React.useState("")
  const [isInternal, setIsInternal] = React.useState(false)
  const [staff, setStaff] = React.useState<StaffUser[] | null>(null)

  React.useEffect(() => {
    const loadTicket = async () => {
      if (!id) {
        return
      }

      try {
        setTicket(await supportRepository.getTicketById(id))
      } catch (error) {
        console.error(error)
        toast.error("Unable to load ticket")
      } finally {
        setIsLoading(false)
      }
    }

    void loadTicket()
  }, [id])

  if (isLoading) {
    return <InlineLoader className="h-screen" />
  }

  if (!ticket) {
    return <div className="p-8 text-center">Ticket not found</div>
  }

  const handleReply = async () => {
    if (!replyText.trim()) {
      return
    }
    const updated = await supportRepository.addMessage(ticket.id, {
      senderId: "admin-agent",
      senderName: "Admin Agent",
      senderRole: "agent",
      text: replyText,
      isInternal,
    })
    setTicket(updated)
    setReplyText("")
    toast.success(isInternal ? "Internal note added" : "Reply sent")
  }

  const isClosed = ticket.status === "closed"
  const sla = slaState(ticket)

  const handleReopen = async () => {
    try {
      await apiClient.post(`/api/support-tickets/${ticket.id}/reopen`, { remarks: "Reopened from the admin app." })
      setTicket(await supportRepository.getTicketById(ticket.id))
      toast.success("Ticket reopened")
    } catch (error) {
      toast.error(getApiErrorMessage(error, "The ticket could not be reopened."))
    }
  }

  const handleStatusChange = async (status: TicketStatus) => {
    try {
      // Closing and escalating have their own actions; the status change call refuses them.
      const updated = status === "closed"
        ? await supportRepository.closeTicket(ticket.id)
        : status === "escalated"
          ? await supportRepository.escalateTicket(ticket.id, "OperationsManager", "Escalated from admin mobile")
          : await supportRepository.updateTicketStatus(ticket.id, status)
      setTicket(updated)
      toast.success("Status updated")
    } catch (error) {
      toast.error(getApiErrorMessage(error, "The status could not be changed."))
    }
  }

  // Agents are office users; customers and technicians do not answer tickets.
  const openAssign = async () => {
    try {
      const users = await userRepository.getUsers({ pageNumber: 1, pageSize: 100 })
      // Whole role names only: "CustomerSupportExecutive" is office staff.
      setStaff(users.filter((user) => user.status === "active" && !user.roles.some((role) => /^(customer|technician|helper)$/i.test(role))))
    } catch (error) {
      toast.error(getApiErrorMessage(error, "The list of staff could not be loaded."))
    }
  }

  const handleAssign = async (userId: string) => {
    try {
      setTicket(await supportRepository.assignTicket(ticket.id, userId))
      setStaff(null)
      toast.success("Ticket assigned")
    } catch (error) {
      toast.error(getApiErrorMessage(error, "The ticket could not be assigned."))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        onBack={() => navigate(-1)}
        title={<span className="whitespace-nowrap">{ticket.ticketNumber}</span>}
        subtitle={ticket.subject}
        actions={
          <>
            {isClosed ? (
              <AdminButton onClick={() => void handleReopen()}>Reopen ticket</AdminButton>
            ) : (
              <>
            <select
              value={ticket.status}
              onChange={(event) => void handleStatusChange(event.target.value as TicketStatus)}
              aria-label="Status"
              className="min-h-11 rounded-xl border border-border bg-white px-4 py-2 text-sm font-bold text-brand-navy outline-none focus:ring-2 focus:ring-brand-gold"
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="escalated">Escalated</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
            {staff ? (
              <select
                aria-label="Assign to"
                autoFocus
                value=""
                onChange={(event) => void handleAssign(event.target.value)}
                onBlur={() => setStaff(null)}
                className="min-h-11 max-w-full rounded-xl border border-border bg-white px-4 py-2 text-sm font-bold text-brand-navy outline-none focus:ring-2 focus:ring-brand-gold"
              >
                <option value="" disabled>{staff.length === 0 ? "No staff found" : "Assign to..."}</option>
                {staff.map((user) => (
                  <option key={user.id} value={user.id}>{user.name}</option>
                ))}
              </select>
            ) : (
              <AdminButton variant="outline" icon={<User size={18} />} onClick={() => void openAssign()}>
                Assign
              </AdminButton>
            )}
            <AdminButton icon={<ShieldAlert size={18} />} onClick={async () => {
              const updated = await supportRepository.escalateTicket(ticket.id, "OperationsManager", "Escalated from admin mobile")
              setTicket(updated)
              toast.success("Ticket escalated")
            }}>
              Escalate
            </AdminButton>
              </>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <div className="space-y-6">
          <AdminCard className="p-6">
            <SectionHeader title="Customer Context" icon={<User size={18} />} />
            <div className="mt-4 space-y-3">
              <p className="text-sm font-bold text-brand-navy">{ticket.customerName}</p>
              {ticket.linkedSrNumber && (
                <button onClick={() => navigate(`/service-requests/${ticket.linkedSrId}`)} className="flex items-center gap-2 text-xs font-bold text-brand-gold">
                  {ticket.linkedSrNumber} <ExternalLink size={12} />
                </button>
              )}
            </div>
          </AdminCard>

          <AdminCard className="p-6">
            <SectionHeader title="Ticket Meta" icon={<ShieldAlert size={18} />} />
            <div className="mt-4 space-y-4">
              <InfoRow label="Category" value={ticket.category.replace("_", " ")} />
              <InfoRow label="Priority" value={ticket.priority} />
              <InfoRow label="Assigned" value={ticket.assignedAgentName ?? "Unassigned"} />
              <InfoRow label="Respond by" value={formatDateTime(ticket.slaDeadline)} plain />
              {sla && (
                <p className={cn("text-right text-sm font-bold", sla.overdue ? "text-status-emergency" : "text-status-completed")}>{sla.label}</p>
              )}
            </div>
          </AdminCard>
        </div>

        <div className="xl:col-span-3">
          <AdminCard className="flex h-[min(720px,80vh)] flex-col overflow-hidden rounded-[40px] p-0">
            <div className="border-b border-border bg-brand-navy/[0.02] p-6">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-brand-navy text-brand-gold">
                  <MessageSquare size={18} />
                </div>
                <div>
                  <p className="text-sm font-bold text-brand-navy">Conversation</p>
                  <p className="text-[10px] uppercase tracking-widest text-brand-muted">{ticket.messages.length} messages</p>
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {ticket.messages.map((message) => (
                <div key={message.id} className={cn("flex flex-col", message.senderRole === "customer" ? "items-start" : "items-end")}>
                  <div className="mb-1 flex items-center gap-2 px-2 text-[10px] uppercase tracking-widest text-brand-muted">
                    <span className="font-bold text-brand-navy">{message.senderName}</span>
                    <span>{formatDateTime(message.timestamp)}</span>
                  </div>
                  <div
                    className={cn(
                      "max-w-[80%] rounded-3xl p-4 text-sm leading-relaxed shadow-sm",
                      message.senderRole === "customer"
                        ? "rounded-tl-none bg-brand-navy text-white"
                        : message.isInternal
                          ? "rounded-tr-none border border-brand-gold/20 bg-brand-gold/10 text-brand-navy italic"
                          : "rounded-tr-none border border-border bg-white text-brand-navy",
                    )}
                  >
                    {message.isInternal && <span className="mb-1 block text-[8px] font-bold uppercase tracking-widest text-brand-gold">Internal Note</span>}
                    <span className="[overflow-wrap:anywhere]">{message.text}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-border p-6">
              {isClosed ? (
                <p className="text-sm text-brand-muted">This ticket is closed. Reopen it to reply.</p>
              ) : (
              <>
              <div className="mb-4 flex gap-2">
                <button
                  onClick={() => setIsInternal(false)}
                  className={cn(
                    "min-h-11 rounded-full px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-all",
                    !isInternal? "bg-brand-navy text-brand-gold" : "bg-brand-navy/5 text-brand-muted",
                  )}
                >
                  Customer Reply
                </button>
                <button
                  onClick={() => setIsInternal(true)}
                  className={cn(
                    "min-h-11 rounded-full px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-all",
                    isInternal? "bg-brand-gold text-brand-navy" : "bg-brand-navy/5 text-brand-muted",
                  )}
                >
                  Internal Note
                </button>
              </div>
              <div className="flex items-end gap-4">
                <textarea
                  maxLength={1024}
                  value={replyText}
                  onChange={(event) => setReplyText(event.target.value)}
                  placeholder={isInternal ? "Add internal note..." : "Reply to customer..."}
                  className="min-h-[110px] flex-1 rounded-3xl bg-brand-navy/5 p-4 text-sm outline-none transition-all focus:ring-2 focus:ring-brand-gold"
                />
                <button
                  onClick={() => void handleReply()}
                  className="flex size-14 items-center justify-center rounded-3xl bg-brand-navy text-brand-gold transition-all hover:scale-105"
                >
                  <Send size={22} />
                </button>
              </div>
              </>
              )}
            </div>
          </AdminCard>
        </div>
      </div>
    </div>
  )
}

function InfoRow({ label, value, plain }: { label: string; value: string; plain?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="shrink-0 text-xs font-bold uppercase tracking-widest text-brand-muted">{label}</span>
      <span className={cn("min-w-0 text-right text-sm font-bold text-brand-navy [overflow-wrap:anywhere]", !plain && "capitalize")}>{value}</span>
    </div>
  )
}
