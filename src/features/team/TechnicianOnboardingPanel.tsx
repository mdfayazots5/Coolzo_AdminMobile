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
const MAX_FILE_BYTES = 2 * 1024 * 1024
const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"]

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
  const [files, setFiles] = React.useState<Record<string, File | undefined>>({})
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

  const upload = (documentId: number, file: File) => {
    const form = new FormData()
    form.append("file", file)
    return apiClient.post(`${base}/${documentId}/file`, form, { headers: { "Content-Type": "multipart/form-data" } })
  }

  // Records the document, then attaches the chosen file to the record just made.
  const record = async (type: string) => {
    await apiClient.post(base, { documents: [{ documentType: type, documentNumber: numbers[type].trim(), documentUrl: null }] })
    const file = files[type]
    if (!file) return
    const list = (await apiClient.get<OnboardingDocument[]>(base)).data
    const added = list.filter((item) => item.documentType === type).sort((a, b) => b.technicianDocumentId - a.technicianDocumentId)[0]
    try {
      await upload(added.technicianDocumentId, file)
    } catch (error) {
      await load()
      throw error
    }
  }

  // The file needs the signed-in token, so it is fetched and then opened from memory.
  const openFile = async (documentId: number, name: string) => {
    try {
      const response = await apiClient.get<Blob>(`${base}/${documentId}/file`, { responseType: "blob" })
      const url = URL.createObjectURL(response.data)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = name
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "The file could not be opened"))
    }
  }

  const chooseFile = (file: File | undefined, input: HTMLInputElement) => {
    if (file && (file.size > MAX_FILE_BYTES || !FILE_TYPES.includes(file.type))) {
      toast.error("Choose a PDF, JPG or PNG file of 2 MB or less")
      input.value = ""
      return undefined
    }
    return file
  }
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
        const current = latest(type)
        const status = current?.verificationStatus
        const needsEntry = !current || status === "Rejected"
        const storedName = current?.storageUrl.startsWith("db:") ? current.storageUrl.slice(3) : ""

        return (
          <details key={type} open={type === currentType} className="rounded-xl border border-brand-navy/10 p-4 space-y-3">
            <summary className="cursor-pointer">
              <span className="inline-flex w-[calc(100%-1.5rem)] flex-wrap items-center justify-between gap-2 align-middle">
                <span className="text-sm font-bold text-brand-navy">{label}</span>
                <span className="text-xs font-bold uppercase tracking-widest text-brand-muted">{status || "Missing"}</span>
              </span>
            </summary>

            {current && (
              <p className="text-xs text-brand-muted break-all">
                Number: {current.documentNumber || "not given"}
                {/^https?:\/\//i.test(current.storageUrl) && (
                  <>
                    {" · "}
                    <a className="underline" href={current.storageUrl} target="_blank" rel="noreferrer">Open link</a>
                  </>
                )}
                {status === "Rejected" && current.verificationRemarks && ` · ${current.verificationRemarks}`}
              </p>
            )}

            {current && storedName && (
              <button
                type="button"
                className="block text-xs font-bold text-brand-navy underline break-all"
                onClick={() => void openFile(current.technicianDocumentId, storedName)}
              >
                Download {storedName}
              </button>
            )}
            {current && !storedName && !current.storageUrl && <p className="text-xs text-brand-muted">No file attached.</p>}

            {canManage && status === "Uploaded" && (
              <label className="block text-xs text-brand-muted">
                {storedName ? "Replace the file" : "Attach the file"} (PDF, JPG or PNG, up to 2 MB)
                <input
                  type="file"
                  accept={FILE_TYPES.join(",")}
                  disabled={Boolean(busy)}
                  className="mt-1 block w-full text-xs"
                  onChange={(event) => {
                    const file = chooseFile(event.target.files?.[0], event.target)
                    event.target.value = ""
                    if (file) {
                      void run(type, () => upload(current.technicianDocumentId, file), `${label} file uploaded`)
                    }
                  }}
                />
              </label>
            )}

            {canManage && needsEntry && (
              <div className="space-y-2">
                <AdminTextField
                  label="Document number"
                  required
                  maxLength={128}
                  value={numbers[type] || ""}
                  onChange={(event) => setNumbers((values) => ({ ...values, [type]: event.target.value }))}
                />
                <label className="block text-xs text-brand-muted">
                  File (PDF, JPG or PNG, up to 2 MB)
                  <input
                    type="file"
                    accept={FILE_TYPES.join(",")}
                    className="mt-1 block w-full text-xs"
                    onChange={(event) => {
                      const file = chooseFile(event.target.files?.[0], event.target)
                      setFiles((values) => ({ ...values, [type]: file }))
                    }}
                  />
                </label>
                <AdminButton
                  size="sm"
                  disabled={!numbers[type]?.trim() || Boolean(busy)}
                  isLoading={busy === type}
                  onClick={() => void run(type, () => record(type), `${label} recorded`)}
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
                    void run(type, () => apiClient.post(`${base}/${current.technicianDocumentId}/verify`, { remarks: null }), `${label} verified`)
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
                      void run(type, () => apiClient.post(`${base}/${current.technicianDocumentId}/reject`, { remarks }), `${label} rejected`)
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
