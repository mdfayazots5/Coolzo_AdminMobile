/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { useNavigate } from "react-router-dom"
import { ChevronLeft, MessageSquare, Send } from "lucide-react"
import { toast } from "sonner"
import { AdminCard } from "@/components/shared/Cards"
import { AdminButton } from "@/components/shared/AdminButton"
import { InlineLoader, SectionHeader } from "@/components/shared/Layout"
import { SupportLookupItem, supportRepository } from "@/core/network/support-repository"
import { Customer } from "@/core/network/customer-repository"
import { CustomerPicker, useCustomerServiceRequests } from "@/features/billing/CustomerPicker"
import { Req } from "@/features/billing/shared"

export default function SupportTicketCreateScreen() {
  const navigate = useNavigate()
  const [categories, setCategories] = React.useState<SupportLookupItem[]>([])
  const [priorities, setPriorities] = React.useState<SupportLookupItem[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)
  const [customer, setCustomer] = React.useState<Customer | null>(null)
  const serviceRequests = useCustomerServiceRequests(customer?.id)
  const [linkedSrId, setLinkedSrId] = React.useState("")
  const [subject, setSubject] = React.useState("")
  const [description, setDescription] = React.useState("")
  const [categoryId, setCategoryId] = React.useState<number | null>(null)
  const [priorityId, setPriorityId] = React.useState<number | null>(null)

  React.useEffect(() => {
    const loadLookups = async () => {
      try {
        const [categoryItems, priorityItems] = await Promise.all([
          supportRepository.getTicketCategories(),
          supportRepository.getTicketPriorities(),
        ])
        setCategories(categoryItems)
        setPriorities(priorityItems)
        setCategoryId(categoryItems[0]?.value ?? null)
        setPriorityId((priorityItems.find((item) => /^medium$/i.test(item.label)) ?? priorityItems[0])?.value ?? null)
      } finally {
        setIsLoading(false)
      }
    }

    void loadLookups()
  }, [])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!customer ||!subject.trim() || !description.trim() || !categoryId || !priorityId) {
      toast.error("Customer, subject, category, priority, and description are required")
      return
    }

    setIsSaving(true)
    try {
      const ticket = await supportRepository.createTicket({
        customerId: customer.id,
        customerName: customer.name,
        subject,
        categoryId,
        priorityId,
        description,
        linkedSrId: linkedSrId || undefined,
      })
      toast.success("Support ticket created")
      navigate(`/support/tickets/${ticket.id}`)
    } catch (error) {
      toast.error("Unable to create support ticket")
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <InlineLoader className="h-screen" />
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="rounded-xl p-2 transition-colors hover:bg-brand-navy/5">
          <ChevronLeft size={20} className="text-brand-navy" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Create Support Ticket</h1>
          <p className="text-sm text-brand-muted">Record a customer complaint</p>
        </div>
      </div>

      <AdminCard className="p-8">
        <SectionHeader title="Ticket Details" icon={<MessageSquare size={18} />} />
        <form className="mt-6 space-y-6" onSubmit={handleSubmit}>
          <CustomerPicker
            selected={customer}
            onSelect={(next) => {
              setCustomer(next)
              setLinkedSrId("")
            }}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-brand-muted">Service request (optional)</label>
              <select
                aria-label="Service request"
                value={linkedSrId}
                disabled={!customer}
                onChange={(event) => setLinkedSrId(event.target.value)}
                className="flex h-10 w-full rounded-[8px] border border-input bg-brand-surface px-3 py-2 text-sm outline-none focus-visible:border-brand-navy focus-visible:ring-1 focus-visible:ring-brand-navy disabled:opacity-60"
              >
                <option value="">{customer ? "Not linked" : "Choose a customer first"}</option>
                {serviceRequests.map((request) => (
                  <option key={request.id} value={request.id}>
                    {request.number} - {request.title}
                  </option>
                ))}
              </select>
            </div>
            <SelectField label="Category" value={categoryId ?? ""} options={categories} onChange={(value) => setCategoryId(Number(value))} />
            <SelectField label="Priority" value={priorityId ?? ""} options={priorities} onChange={(value) => setPriorityId(Number(value))} />
          </div>

          <Field label="Subject" value={subject} onChange={setSubject} placeholder="Short customer-facing issue summary" maxLength={128} />

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-brand-muted">Description<Req /></label>
            <textarea
              required
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Full issue details"
              maxLength={1024}
              className="min-h-[180px] w-full rounded-[8px] border border-input bg-brand-surface px-3 py-2 text-sm outline-none focus-visible:border-brand-navy focus-visible:ring-1 focus-visible:ring-brand-navy"
            />
          </div>

          <div className="flex justify-end gap-3">
            <AdminButton type="button" variant="secondary" onClick={() => navigate("/support/tickets")}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={isSaving} icon={<Send size={18} />}>
              Create Ticket
            </AdminButton>
          </div>
        </form>
      </AdminCard>
    </div>
  )
}

function Field({ label, value, onChange, placeholder, maxLength }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; maxLength?: number }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-semibold uppercase tracking-wider text-brand-muted">{label}<Req /></label>
      <input
        required
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        className="flex h-10 w-full rounded-[8px] border border-input bg-brand-surface px-3 py-2 text-sm outline-none focus-visible:border-brand-navy focus-visible:ring-1 focus-visible:ring-brand-navy"
      />
    </div>
  )
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: number | string
  options: SupportLookupItem[]
  onChange: (value: string) => void
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-semibold uppercase tracking-wider text-brand-muted">{label}<Req /></label>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="flex h-10 w-full rounded-[8px] border border-input bg-brand-surface px-3 py-2 text-sm outline-none focus-visible:border-brand-navy focus-visible:ring-1 focus-visible:ring-brand-navy"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}
