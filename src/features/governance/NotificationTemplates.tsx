/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { toast } from "sonner"
import { Bell, Eye, Mail, MessageSquare, Save, Smartphone, Tag, Zap } from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { AdminButton } from "@/components/shared/AdminButton"
import { InlineLoader } from "@/components/shared/Layout"
import {
  governanceRepository,
  NotificationChannel,
  NotificationSendLog,
  NotificationTemplate,
} from "@/core/network/governance-repository"
import { cn, formatDate, formatDateTime } from "@/lib/utils"

const SAMPLE_VALUES: Record<string, string> = {
  CustomerName: "Aditi Sharma",
  TechnicianName: "Suresh Kumar",
  BookingReference: "BK-10234",
  ServiceName: "General AC Service",
  VisitDate: "13 Jan 2027",
  SlotLabel: "10 am to 12 noon",
  JobNo: "SR-99281",
  JobNumber: "SR-99281",
  ETATime: "2:00 pm",
  InvoiceNumber: "INV-1024",
  Amount: "\u20B91,500",
  OtpCode: "123456",
  TicketNumber: "TKT-512",
}

// Fills both {{Tag}} and {Tag}; a tag with no sample still reads as words, never as braces.
const fillPreview = (body: string) =>
  body.replace(/\{{1,2}\s*(\w+)\s*\}{1,2}/g, (_match, tag: string) =>
    SAMPLE_VALUES[tag] ?? `[sample ${tag.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase()}]`,
  )

export default function NotificationTemplates() {
  const [templates, setTemplates] = React.useState<NotificationTemplate[]>([])
  const [sendLogs, setSendLogs] = React.useState<NotificationSendLog[]>([])
  const [selectedTemplate, setSelectedTemplate] = React.useState<NotificationTemplate | null>(null)
  const [editBody, setEditBody] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(true)
  // On narrow screens the list and the editor take turns, so a tap always changes what is on screen.
  const [isEditing, setIsEditing] = React.useState(false)
  const bodyRef = React.useRef<HTMLTextAreaElement>(null)

  React.useEffect(() => {
    const loadData = async () => {
      try {
        const [templateData, logData] = await Promise.all([
          governanceRepository.getNotificationTemplates(),
          governanceRepository.getNotificationSendLogs(),
        ])
        setTemplates(templateData)
        setSendLogs(logData)
        setSelectedTemplate(templateData[0] ?? null)
        setEditBody(templateData[0]?.body ?? "")
      } finally {
        setIsLoading(false)
      }
    }

    void loadData()
  }, [])

  const selectTemplate = (template: NotificationTemplate) => {
    setSelectedTemplate(template)
    setEditBody(template.body)
    setIsEditing(true)
    window.scrollTo(0, 0)
  }

  const insertTag = (tag: string) => {
    const text = `{{${tag.replace(/[{}]/g, "")}}}`
    const start = bodyRef.current?.selectionStart ?? editBody.length
    const end = bodyRef.current?.selectionEnd ?? editBody.length
    setEditBody(editBody.slice(0, start) + text + editBody.slice(end))
    requestAnimationFrame(() => {
      bodyRef.current?.focus()
      bodyRef.current?.setSelectionRange(start + text.length, start + text.length)
    })
  }

  const handleSave = async () => {
    if (!selectedTemplate) return
    const updated = await governanceRepository.updateNotificationTemplate(selectedTemplate.id, {
      body: editBody,
      channelToggles: selectedTemplate.channelToggles,
      isEnabled: selectedTemplate.isEnabled,
    })
    setTemplates((current) => current.map((item) => (item.id === updated.id ? updated : item)))
    setSelectedTemplate(updated)
    toast.success("Template updated")
  }

  const toggleChannel = (channel: NotificationChannel) => {
    if (!selectedTemplate) return
    setSelectedTemplate({
      ...selectedTemplate,
      channelToggles: {
        ...selectedTemplate.channelToggles,
        [channel]: !selectedTemplate.channelToggles[channel],
      },
    })
  }

  if (isLoading) {
    return <InlineLoader className="h-screen" />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Notification Templates</h1>
        <p className="text-sm text-brand-muted">Edit the messages sent to customers and staff.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <div className={cn("space-y-4 xl:col-span-1 xl:block", isEditing && "hidden")}>
          {templates.length === 0 && <p className="text-sm text-brand-muted">No templates yet.</p>}
          {templates.map((template) => (
            <AdminCard
              key={template.id}
              onClick={() => selectTemplate(template)}
              className={cn(
                "cursor-pointer p-4 transition-all border-2",
                selectedTemplate?.id === template.id ? "border-brand-gold bg-brand-gold/5" : "border-transparent hover:border-brand-navy/20",
              )}
            >
              <div className="mb-2 flex items-center gap-2">
                <ChannelIcon channel={template.channel} />
                <span className="text-xs font-bold uppercase tracking-widest text-brand-navy">{template.triggerEvent}</span>
              </div>
              <p className="line-clamp-2 text-xs text-brand-muted">{template.body}</p>
              <div className="mt-3 flex items-center justify-between">
                <span className={cn("rounded-full px-2 py-0.5 text-[8px] font-bold uppercase tracking-widest", template.isEnabled ? "bg-status-completed/10 text-status-completed" : "bg-brand-muted/10 text-brand-muted")}>
                  {template.isEnabled ? "Enabled" : "Disabled"}
                </span>
                <span className="text-[8px] font-bold uppercase tracking-widest text-brand-muted">v{template.version}</span>
              </div>
            </AdminCard>
          ))}
        </div>

        <div className={cn("xl:col-span-2 xl:block", !isEditing && "hidden")}>
          <button type="button" onClick={() => setIsEditing(false)} className="mb-3 min-h-11 text-sm font-bold text-brand-navy underline xl:hidden">
            Back to templates
          </button>
          {selectedTemplate ? (
            <AdminCard className="p-4 sm:p-8">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-brand-navy">{selectedTemplate.triggerEvent}</h2>
                  <p className="text-[10px] uppercase tracking-widest text-brand-muted">{selectedTemplate.recipientType.replace("_", " ")}</p>
                </div>
                <div className="flex gap-2">
                  <AdminButton size="sm" icon={<Save size={14} />} onClick={() => void handleSave()}>
                    Save
                  </AdminButton>
                </div>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="mb-2 ml-4 block text-[10px] font-bold uppercase tracking-widest text-brand-muted">Message</label>
                  <textarea
                    ref={bodyRef}
                    aria-label="Message"
                    maxLength={4000}
                    value={editBody}
                    onChange={(event) => setEditBody(event.target.value)}
                    className="h-64 w-full rounded-[32px] bg-brand-navy/5 p-6 text-sm outline-none transition-all focus:ring-2 focus:ring-brand-gold"
                  />
                </div>

                <div>
                  <label className="mb-3 ml-4 block text-[10px] font-bold uppercase tracking-widest text-brand-muted">Insert a detail</label>
                  <div className="flex flex-wrap gap-2">
                    {selectedTemplate.mergeTags.map((tag) => (
                      <button key={tag} type="button" onClick={() => insertTag(tag)} className="flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-brand-navy">
                        <Tag size={10} />
                        {tag.replace(/[{}]/g, "")}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-3 ml-4 block text-[10px] font-bold uppercase tracking-widest text-brand-muted">Send by</label>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-2">
                    {(Object.keys(selectedTemplate.channelToggles) as NotificationChannel[]).map((channel) => (
                      <button
                        key={channel}
                        type="button"
                        role="switch"
                        aria-checked={selectedTemplate.channelToggles[channel]}
                        onClick={() => toggleChannel(channel)}
                        className="flex min-h-11 items-center justify-between gap-2 rounded-2xl border border-border bg-white px-3 py-2 text-sm font-bold text-brand-navy"
                      >
                        <span>{{ whatsapp: "WhatsApp", email: "Email", sms: "SMS", push: "Push" }[channel] ?? channel}</span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-6 text-right text-xs">{selectedTemplate.channelToggles[channel] ? "On" : "Off"}</span>
                          <span className={cn("flex h-5 w-9 items-center rounded-full p-0.5", selectedTemplate.channelToggles[channel] ? "justify-end bg-status-completed" : "justify-start bg-brand-muted/40")}>
                            <span className="size-4 rounded-full bg-white shadow" />
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-[32px] border border-brand-gold/20 bg-brand-gold/5 p-6">
                  <div className="mb-3 flex items-center gap-2">
                    <Eye size={16} className="text-brand-gold" />
                    <span className="text-xs font-bold uppercase tracking-widest text-brand-navy">Preview</span>
                  </div>
                  <p className="text-sm italic leading-relaxed text-brand-navy">
                    {fillPreview(editBody)}
                  </p>
                </div>

                <div>
                  <label className="mb-3 ml-4 block text-[10px] font-bold uppercase tracking-widest text-brand-muted">Version History</label>
                  <div className="space-y-2">
                    {selectedTemplate.versionHistory.slice(0, 10).map((version) => (
                      <div key={`${selectedTemplate.id}-${version.version}`} className="flex items-center justify-between rounded-2xl bg-brand-navy/5 px-4 py-3">
                        <span className="text-xs font-bold text-brand-navy">v{version.version}</span>
                        <span className="text-[10px] uppercase tracking-widest text-brand-muted">{version.updatedBy}</span>
                        <span className="text-[10px] uppercase tracking-widest text-brand-muted">{formatDate(version.updatedAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </AdminCard>
          ) : null}
        </div>

        <AdminCard className={cn("p-6 xl:block", isEditing && "hidden")}>
          <div className="mb-4 flex items-center gap-2">
            <Zap size={18} className="text-brand-navy" />
            <h3 className="text-sm font-bold uppercase tracking-widest text-brand-navy">Sent messages</h3>
          </div>
          <div className="space-y-3">
            {sendLogs.length === 0 && <p className="text-sm text-brand-muted">No messages sent yet.</p>}
            {sendLogs.map((log) => (
              <div key={log.id} className="rounded-2xl bg-brand-navy/5 p-4">
                <p className="text-sm font-bold text-brand-navy">{log.triggerEvent}</p>
                <p className="text-[10px] uppercase tracking-widest text-brand-muted">{log.channel} • {log.recipient}</p>
                <p className="text-xs text-brand-muted">{formatDateTime(log.sentAt)}</p>
                <p className={cn("mt-2 text-[10px] font-bold uppercase tracking-widest", log.status === "failed" ? "text-status-emergency" : "text-status-completed")}>
                  {log.status}
                </p>
              </div>
            ))}
          </div>
        </AdminCard>
      </div>
    </div>
  )
}

function ChannelIcon({ channel }: { channel: NotificationChannel }) {
  switch (channel) {
    case "whatsapp":
      return <MessageSquare size={16} className="text-status-completed" />
    case "email":
      return <Mail size={16} className="text-brand-navy" />
    case "push":
      return <Smartphone size={16} className="text-brand-gold" />
    default:
      return <Bell size={16} className="text-brand-muted" />
  }
}
