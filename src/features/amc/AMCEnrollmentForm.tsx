/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { toast } from "sonner"
import { CheckCircle2, ChevronRight, FileText, Info, User } from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { SectionHeader, InlineLoader } from "@/components/shared/Layout"
import { PageHeader } from "@/components/shared/PageHeader"
import { AdminButton } from "@/components/shared/AdminButton"
import { amcRepository } from "@/core/network/amc-repository"
import { apiClient } from "@/core/network/api-client"
import { getApiErrorMessage } from "@/core/network/api-error"
import { Customer, customerRepository } from "@/core/network/customer-repository"
import { CustomerPicker } from "@/features/billing/CustomerPicker"
import { EmptyState, money, Req } from "@/features/billing/shared"
import { cn, formatDate } from "@/lib/utils"

interface Plan {
  amcPlanId: number
  planName: string
  planDescription: string
  durationInMonths: number
  visitCount: number
  priceAmount: number
  termsAndConditions: string
}

interface CustomerInvoice {
  invoiceId: number
  invoiceNumber: string
  quotationId: number
  currentStatus: string
  grandTotalAmount: number
  balanceAmount: number
  invoiceDateUtc: string
}

interface InvoiceJob {
  jobCardId: number
  jobCardNumber: string
  serviceName: string
}

const STEPS = ["Select customer", "Choose plan", "Choose the completed job", "Review"]

const toDateInput = (date: Date) => date.toLocaleDateString("en-CA")

export default function AMCEnrollmentForm() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [step, setStep] = React.useState(1)
  const [customer, setCustomer] = React.useState<Customer | null>(null)
  const [plans, setPlans] = React.useState<Plan[] | null>(null)
  const [plansError, setPlansError] = React.useState("")
  const [plan, setPlan] = React.useState<Plan | null>(null)
  const [invoices, setInvoices] = React.useState<CustomerInvoice[] | null>(null)
  const [invoice, setInvoice] = React.useState<CustomerInvoice | null>(null)
  const [job, setJob] = React.useState<InvoiceJob | null>(null)
  const [startDate, setStartDate] = React.useState(() => toDateInput(new Date()))
  const [remarks, setRemarks] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  React.useEffect(() => {
    apiClient
      .get<Plan[]>("/api/amc/plans", { params: { isActive: true, pageSize: 50 } })
      .then((response) => setPlans(response.data))
      .catch((error) => setPlansError(getApiErrorMessage(error, "Could not load the AMC plans.")))
  }, [])

  const chooseCustomer = (next: Customer) => {
    setCustomer(next)
    setInvoice(null)
    setJob(null)
    setInvoices(null)
    setStep(2)
    apiClient
      .get<CustomerInvoice[]>("/api/invoices", { params: { customerId: next.id, pageSize: 50 } })
      .then((response) => setInvoices(response.data))
      .catch((error) => {
        setInvoices([])
        toast.error(getApiErrorMessage(error, "Could not load this customer's invoices."))
      })
  }

  // Opened from a customer page (?customerId=) or a renewal (?renew=contract id).
  React.useEffect(() => {
    const load = async () => {
      let customerId = searchParams.get("customerId")
      const renewId = searchParams.get("renew")
      if (renewId) {
        const contract = await amcRepository.getContractById(renewId)
        if (contract) {
          customerId = contract.customerId
          const next = new Date(contract.endDate)
          next.setDate(next.getDate() + 1)
          if (next.getTime() > Date.now()) setStartDate(toDateInput(next))
        }
      }
      if (!customerId) return
      const found = await customerRepository.getCustomerById(customerId)
      if (found) chooseCustomer(found)
    }
    load().catch(() => toast.error("Could not load the customer. Search for them instead."))
  }, [])

  const chooseInvoice = async (next: CustomerInvoice) => {
    try {
      const response = await apiClient.get<InvoiceJob>(`/api/quotations/${next.quotationId}`)
      setInvoice(next)
      setJob(response.data)
      setStep(4)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not read the job for this invoice."))
    }
  }

  const handleSubmit = async () => {
    if (!customer || !plan || !invoice || !job || !startDate) {
      return
    }

    setIsSubmitting(true)
    try {
      const response = await apiClient.post<{ customerAmcId: number }>("/api/amc/assign", {
        customerId: Number(customer.id),
        amcPlanId: plan.amcPlanId,
        jobCardId: job.jobCardId,
        invoiceId: invoice.invoiceId,
        startDateUtc: `${startDate}T00:00:00Z`,
        remarks: remarks.trim() || null,
      })
      toast.success("Customer enrolled in AMC")
      navigate(`/amc/contract/${response.data.customerAmcId}`)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not enrol the customer."))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        onBack={() => (step > 1 ? setStep(step - 1) : navigate(-1))}
        title="Enrol customer in AMC"
        subtitle={`Step ${step} of 4: ${STEPS[step - 1]}`}
      />

      <div className="flex items-center gap-2">
        {STEPS.map((label, index) => (
          <div key={label} className={cn("h-1.5 flex-1 rounded-full", index < step ? "bg-brand-gold" : "bg-brand-navy/5")} />
        ))}
      </div>

      {customer && step > 1 && (
        <p className="text-sm text-brand-muted">
          Customer: <span className="font-bold text-brand-navy">{customer.name}</span> · {customer.phone}
        </p>
      )}

      {step === 1 && (
        <AdminCard className="p-8">
          <SectionHeader title="Find Customer" icon={<User size={18} />} />
          <CustomerPicker selected={null} onSelect={(next) => next && chooseCustomer(next)} />
        </AdminCard>
      )}

      {step === 2 &&
        (plansError ? (
          <EmptyState message={plansError} />
        ) : !plans ? (
          <InlineLoader />
        ) : plans.length === 0 ? (
          <EmptyState message="No active AMC plan. Add one in Settings, Pricing, AMC and Warranty." actionLabel="Open settings" onAction={() => navigate("/settings/master/amc")} />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {plans.map((item) => (
              <AdminCard key={item.amcPlanId} className={cn("flex h-full flex-col gap-3 border-2 p-6", plan?.amcPlanId === item.amcPlanId ? "border-brand-gold bg-brand-gold/5" : "border-transparent")}>
                <h3 className="text-lg font-bold text-brand-navy [overflow-wrap:anywhere]">{item.planName}</h3>
                <p className="text-2xl font-bold text-brand-navy">{money(item.priceAmount)}</p>
                <p className="flex items-start gap-2 text-sm text-brand-navy">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-status-completed" />
                  {item.visitCount} visit{item.visitCount === 1 ? "" : "s"} in {item.durationInMonths} months
                </p>
                <p className="flex-1 text-xs text-brand-muted [overflow-wrap:anywhere]">{item.planDescription}</p>
                <AdminButton className="w-full" variant="outline" onClick={() => { setPlan(item); setStep(3) }}>
                  Select plan
                </AdminButton>
              </AdminCard>
            ))}
          </div>
        ))}

      {step === 3 && (
        <AdminCard className="p-6">
          <SectionHeader title="Choose the completed job" icon={<FileText size={18} />} />
          <p className="mb-4 text-sm text-brand-muted">An AMC starts from a finished job. Choose that job's invoice.</p>
          {!invoices ? (
            <InlineLoader />
          ) : invoices.length === 0 ? (
            <EmptyState message="This customer has no invoice yet. Finish a job and raise its invoice first." />
          ) : (
            <ul className="space-y-2">
              {invoices.map((item) => (
                <li key={item.invoiceId}>
                  <button type="button" onClick={() => void chooseInvoice(item)} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-white p-4 text-left hover:border-brand-gold">
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-brand-navy [overflow-wrap:anywhere]">{item.invoiceNumber}</span>
                      <span className="block text-xs text-brand-muted">
                        {formatDate(item.invoiceDateUtc)} · {money(item.grandTotalAmount)}
                        {item.balanceAmount > 0 ? ` · ${money(item.balanceAmount)} unpaid` : " · Paid"}
                      </span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-brand-gold" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      )}

      {step === 4 && customer && plan && invoice && job && (
        <AdminCard className="space-y-5 p-6">
          <SectionHeader title="Enrolment Summary" icon={<Info size={18} />} />
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Summary label="Plan" value={plan.planName} />
            <Summary label="Plan price" value={money(plan.priceAmount)} />
            <Summary label="Visits" value={`${plan.visitCount} in ${plan.durationInMonths} months`} />
            <Summary label="Job" value={[job.jobCardNumber, job.serviceName].filter(Boolean).join(" · ")} />
            <Summary label="Invoice" value={invoice.invoiceNumber} />
          </dl>
          {plan.termsAndConditions && <p className="text-xs text-brand-muted">{plan.termsAndConditions}</p>}
          <label className="block space-y-1 text-[11px] font-semibold uppercase tracking-wider text-brand-muted">
            Start date<Req />
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="block h-11 w-full rounded-[8px] border border-input bg-white px-3 text-sm font-normal normal-case tracking-normal text-brand-navy sm:w-60" />
          </label>
          <label className="block space-y-1 text-[11px] font-semibold uppercase tracking-wider text-brand-muted">
            Remarks
            <textarea value={remarks} maxLength={512} onChange={(event) => setRemarks(event.target.value)} rows={2} className="block w-full rounded-[8px] border border-input bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-brand-navy" />
          </label>
          <p className="rounded-2xl bg-brand-navy/5 p-4 text-sm text-brand-navy">
            Enrolling does not take or record any payment. Record money on the invoice when you receive it.
          </p>
          <AdminButton onClick={() => void handleSubmit()} disabled={isSubmitting || !startDate}>
            {isSubmitting ? "Enrolling..." : "Enrol customer"}
          </AdminButton>
        </AdminCard>
      )}
    </div>
  )
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-widest text-brand-muted">{label}</dt>
      <dd className="text-sm font-bold text-brand-navy [overflow-wrap:anywhere]">{value}</dd>
    </div>
  )
}
