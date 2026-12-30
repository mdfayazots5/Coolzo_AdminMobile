import * as React from "react"
import { toast } from "sonner"
import { ShieldCheck } from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { AdminButton } from "@/components/shared/AdminButton"
import { AdminTextField } from "@/components/shared/AdminTextField"
import { SectionHeader } from "@/components/shared/Layout"
import { apiClient } from "@/core/network/api-client"
import { getApiErrorMessage } from "@/core/network/api-error"

interface WarrantyClaim {
  warrantyClaimId: number
  claimDateUtc: string
  currentStatus: string
  claimRemarks: string
  revisitRequestId?: number | null
}

interface WarrantyStatus {
  isEligible: boolean
  eligibilityMessage: string
  coverageEndDateUtc?: string | null
  claims: WarrantyClaim[]
}

const formatDate = (value?: string | null) => (value ? new Date(value).toLocaleDateString("en-IN") : "")

export function InvoiceWarrantyPanel({ invoiceId }: { invoiceId: string }) {
  const [status, setStatus] = React.useState<WarrantyStatus | null>(null)
  const [loadError, setLoadError] = React.useState("")
  const [remarks, setRemarks] = React.useState("")
  const [issue, setIssue] = React.useState("")
  const [isSaving, setIsSaving] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const response = await apiClient.get<WarrantyStatus>(`/api/warranty/invoice/${Number(invoiceId)}`)
      setStatus(response.data)
      setLoadError("")
    } catch (error) {
      setLoadError(getApiErrorMessage(error, "Warranty details are not available"))
    }
  }, [invoiceId])

  React.useEffect(() => {
    void load()
  }, [load])

  const run = async (action: () => Promise<unknown>, message: string) => {
    setIsSaving(true)
    try {
      await action()
      toast.success(message)
      setRemarks("")
      setIssue("")
      await load()
    } catch (error) {
      toast.error(getApiErrorMessage(error, "The action could not be completed"))
    } finally {
      setIsSaving(false)
    }
  }

  // A revisit is booked against the job the invoice was raised from.
  const bookRevisit = async (claim: WarrantyClaim) => {
    const invoice = await apiClient.get<{ quotationId: number }>(`/api/invoices/${Number(invoiceId)}`)
    const quotation = await apiClient.get<{ jobCardId: number }>(`/api/quotations/${invoice.data.quotationId}`)
    await apiClient.post("/api/revisit/request", {
      originalJobCardId: quotation.data.jobCardId,
      revisitType: "Warranty",
      preferredVisitDateUtc: null,
      issueSummary: issue.trim(),
      requestRemarks: null,
      customerAmcId: null,
      warrantyClaimId: claim.warrantyClaimId,
      chargeAmount: null,
    })
  }

  const openClaim = status?.claims.find((claim) => !claim.revisitRequestId)

  return (
    <AdminCard className="p-6">
      <SectionHeader title="Warranty" icon={<ShieldCheck size={18} />} />
      <div className="mt-4 space-y-3 text-sm">
        {loadError && <p className="text-brand-muted">{loadError}</p>}

        {status && (
          <>
            <p className="text-brand-navy">{status.eligibilityMessage}</p>
            {status.coverageEndDateUtc && (
              <p className="text-xs text-brand-muted">Cover ends {formatDate(status.coverageEndDateUtc)}</p>
            )}

            {status.claims.map((claim) => (
              <div key={claim.warrantyClaimId} className="rounded-xl bg-brand-navy/5 p-3 text-xs text-brand-navy">
                <p className="font-bold">
                  Claim {formatDate(claim.claimDateUtc)} · {claim.currentStatus}
                </p>
                {claim.claimRemarks && <p>{claim.claimRemarks}</p>}
                {claim.revisitRequestId && <p>Revisit booked</p>}
              </div>
            ))}

            {openClaim ? (
              <div className="space-y-2">
                <AdminTextField label="Problem for the revisit" maxLength={256} value={issue} onChange={(event) => setIssue(event.target.value)} />
                <AdminButton
                  fullWidth
                  size="sm"
                  disabled={!issue.trim() || isSaving}
                  isLoading={isSaving}
                  onClick={() => void run(() => bookRevisit(openClaim), "Revisit requested")}
                >
                  Request revisit
                </AdminButton>
              </div>
            ) : (
              status.isEligible && (
                <div className="space-y-2">
                  <AdminTextField label="Claim remarks" maxLength={512} value={remarks} onChange={(event) => setRemarks(event.target.value)} />
                  <AdminButton
                    fullWidth
                    size="sm"
                    disabled={!remarks.trim() || isSaving}
                    isLoading={isSaving}
                    onClick={() =>
                      void run(
                        () => apiClient.post("/api/warranty/claim", { invoiceId: Number(invoiceId), claimRemarks: remarks.trim() }),
                        "Warranty claim raised"
                      )
                    }
                  >
                    Raise warranty claim
                  </AdminButton>
                </div>
              )
            )}
          </>
        )}
      </div>
    </AdminCard>
  )
}
