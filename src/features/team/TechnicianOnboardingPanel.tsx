import * as React from "react"
import { toast } from "sonner"
import { UserCheck } from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { AdminButton } from "@/components/shared/AdminButton"
import { AdminTextField } from "@/components/shared/AdminTextField"
import { SectionHeader } from "@/components/shared/Layout"
import { useRBAC } from "@/core/auth/RBACProvider"
import { apiClient } from "@/core/network/api-client"
import { getApiErrorMessage } from "@/core/network/api-error"

// The server activates a technician only when all three are verified.
export const REQUIRED_DOCUMENTS = [
  { type: "IdentityProof", label: "Identity proof" },
  { type: "AddressProof", label: "Address proof" },
  { type: "TechnicalCertificate", label: "Technical certificate" },
]
const PASS_SCORE = 70

interface OnboardingDocument {
  technicianDocumentId: number
  documentType: string
  documentNumber: string
  storageUrl: string
  verificationStatus: string
  verificationRemarks: string
}

export function TechnicianOnboardingPanel({ technicianId, onChanged }: { technicianId: string; onChanged: () => void }) {
  const { allows } = useRBAC()
  const canManage = allows("user.update")
  const [documents, setDocuments] = React.useState<OnboardingDocument[]>([])
  const [numbers, setNumbers] = React.useState<Record<string, string>>({})
  const [links, setLinks] = React.useState<Record<string, string>>({})
  const [assessmentCode, setAssessmentCode] = React.useState("")
  const [score, setScore] = React.useState("")
  const [trainingName, setTrainingName] = React.useState("")
  const [trainingScore, setTrainingScore] = React.useState("")
  const [busy, setBusy] = React.useState("")

  const load = React.useCallback(async () => {
    try {
      const response = await apiClient.get<OnboardingDocument[]>(`/api/technicians/${Number(technicianId)}/documents`)
      setDocuments(response.data)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Unable to load onboarding documents"))
    }
  }, [technicianId])

  React.useEffect(() => {
    void load()
  }, [load])

  const run = async (key: string, action: () => Promise<unknown>, message: string) => {
    setBusy(key)
    try {
      await action()
      toast.success(message)
      await load()
      onChanged()
    } catch (error) {
      toast.error(getApiErrorMessage(error, "The action could not be completed"))
    } finally {
      setBusy("")
    }
  }

  const base = `/api/technicians/${Number(technicianId)}/documents`
  // The latest entry of a type is the one that counts.
  const latest = (type: string) =>
    documents
      .filter((item) => item.documentType === type)
      .sort((a, b) => b.technicianDocumentId - a.technicianDocumentId)[0]

  const allVerified = REQUIRED_DOCUMENTS.every(({ type }) => latest(type)?.verificationStatus === "Verified")
  const verifiedCount = REQUIRED_DOCUMENTS.filter(({ type }) => latest(type)?.verificationStatus === "Verified").length
  // Only the step in hand starts open.
  const currentType = REQUIRED_DOCUMENTS.find(({ type }) => latest(type)?.verificationStatus !== "Verified")?.type
  const validScore = (value: string) => value !== "" && Number(value) >= PASS_SCORE && Number(value) <= 100
  const canActivate = allVerified && assessmentCode.trim() && trainingName.trim() && validScore(score) && validScore(trainingScore)

  return (
    <AdminCard className="p-6 space-y-5">
      <SectionHeader title="Onboarding" icon={<UserCheck size={18} />} className="border-t-0 pt-0" />
      <p className="text-sm text-brand-muted">
        Record and verify all three documents, then enter the assessment and training results to activate.
      </p>
      <p className="text-sm font-bold text-brand-navy">
        {verifiedCount} of {REQUIRED_DOCUMENTS.length} documents verified
      </p>

      {REQUIRED_DOCUMENTS.map(({ type, label }) => {
        const document = latest(type)
        const status = document?.verificationStatus
        const needsEntry = !document || status === "Rejected"

        return (
          <details key={type} open={type === currentType} className="rounded-xl border border-brand-navy/10 p-4 space-y-3">
            <summary className="cursor-pointer">
              <span className="inline-flex w-[calc(100%-1.5rem)] flex-wrap items-center justify-between gap-2 align-middle">
                <span className="text-sm font-bold text-brand-navy">{label}</span>
                <span className="text-xs font-bold uppercase tracking-widest text-brand-muted">{status || "Missing"}</span>
              </span>
            </summary>

            {document && (
              <p className="text-xs text-brand-muted break-all">
                Number: {document.documentNumber || "not given"}
                {/^https?:\/\//i.test(document.storageUrl) && (
                  <>
                    {" · "}
                    <a className="underline" href={document.storageUrl} target="_blank" rel="noreferrer">Open file</a>
                  </>
                )}
                {status === "Rejected" && document.verificationRemarks && ` · ${document.verificationRemarks}`}
              </p>
            )}

            {canManage && needsEntry && (
              <div className="space-y-2">
                <AdminTextField
                  label="Document number"
                  required
                  maxLength={128}
                  value={numbers[type] || ""}
                  onChange={(event) => setNumbers((current) => ({ ...current, [type]: event.target.value }))}
                />
                <AdminTextField
                  label="Link to the file (optional)"
                  maxLength={512}
                  value={links[type] || ""}
                  onChange={(event) => setLinks((current) => ({ ...current, [type]: event.target.value }))}
                />
                <AdminButton
                  size="sm"
                  disabled={!numbers[type]?.trim() || Boolean(busy)}
                  isLoading={busy === type}
                  onClick={() =>
                    void run(
                      type,
                      () =>
                        apiClient.post(base, {
                          documents: [{ documentType: type, documentNumber: numbers[type].trim(), documentUrl: links[type]?.trim() || null }],
                        }),
                      `${label} recorded`
                    )
                  }
                >
                  Save document
                </AdminButton>
              </div>
            )}

            {canManage && status === "Uploaded" && (
              <div className="flex flex-wrap gap-2">
                <AdminButton
                  size="sm"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    void run(type, () => apiClient.post(`${base}/${document.technicianDocumentId}/verify`, { remarks: null }), `${label} verified`)
                  }
                >
                  Verify
                </AdminButton>
                <AdminButton
                  size="sm"
                  variant="secondary"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    const remarks = window.prompt("Why is this document rejected?")?.trim()
                    if (remarks) {
                      void run(type, () => apiClient.post(`${base}/${document.technicianDocumentId}/reject`, { remarks }), `${label} rejected`)
                    }
                  }}
                >
                  Reject
                </AdminButton>
              </div>
            )}
          </details>
        )
      })}

      {canManage && (
        <details open={allVerified} className="space-y-2">
          <summary className="cursor-pointer text-sm font-bold text-brand-navy">Assessment and training</summary>
          <AdminTextField label="Assessment code" required maxLength={64} value={assessmentCode} onChange={(event) => setAssessmentCode(event.target.value)} />
          <AdminTextField label={`Assessment score (${PASS_SCORE} to 100)`} required type="number" value={score} onChange={(event) => setScore(event.target.value)} />
          <AdminTextField label="Training name" required maxLength={128} value={trainingName} onChange={(event) => setTrainingName(event.target.value)} />
          <AdminTextField label={`Training score (${PASS_SCORE} to 100)`} required type="number" value={trainingScore} onChange={(event) => setTrainingScore(event.target.value)} />
          <AdminButton
            fullWidth
            disabled={!canActivate || Boolean(busy)}
            isLoading={busy === "activate"}
            onClick={() =>
              void run(
                "activate",
                () =>
                  apiClient.post(`/api/technician-onboarding/${Number(technicianId)}/activate`, {
                    assessmentCode: assessmentCode.trim(),
                    scorePercentage: Number(score),
                    trainingName: trainingName.trim(),
                    certificationNumber: null,
                    trainingScorePercentage: Number(trainingScore),
                    remarks: null,
                  }),
                "Technician activated"
              )
            }
          >
            Activate technician
          </AdminButton>
          {!allVerified && <p className="text-xs text-brand-muted">All three documents must be verified first.</p>}
        </details>
      )}
    </AdminCard>
  )
}
