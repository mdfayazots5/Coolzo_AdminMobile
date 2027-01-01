/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { InlineLoader, SectionHeader } from "@/components/shared/Layout"
import { AdminCard } from "@/components/shared/Cards"
import { AdminButton } from "@/components/shared/AdminButton"
import { AdminTextField } from "@/components/shared/AdminTextField"
import { StatusBadge } from "@/components/shared/Badges"
import { useMasterData } from "@/core/master-data/MasterDataProvider"
import { asOptionalNumber, getMetadataBoolean, getMetadataNumber, getMetadataString, getMetadataStringList, parseCsvList, toSlugCode } from "./configuration-utils"
import { AlertTriangle, GitBranchPlus, Save, ShieldCheck, Siren, Wrench, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useLocation } from "react-router-dom"
import { roleRepository, Role } from "@/core/network/role-repository"
import { governanceRepository, NotificationTemplate } from "@/core/network/governance-repository"
import { UserRole } from "@/store/auth-store"
import { SectionTabs } from "./SectionTabs"

interface MasterRuleFormState {
  id?: string
  code: string
  label: string
  description: string
  sortOrder: string
  isActive: boolean
  isPublished: boolean
}

interface JobStatusFormState extends MasterRuleFormState {
  colorHex: string
  nextStatuses: string
  isTerminal: boolean
}

interface UrgencyFormState extends MasterRuleFormState {
  surchargePercent: string
  escalationPolicyKey: string
}

interface SkillFormState extends MasterRuleFormState {
  certificationRequired: boolean
}

interface SlaTargetFormState {
  id?: string
  key: string
  label: string
  assignmentHours: string
  arrivalHours: string
  completionHours: string
  isActive: boolean
}

interface EscalationRuleFormState {
  id?: string
  key: string
  ruleName: string
  triggerEvent: string
  thresholdMinutes: string
  recipientRoles: string
  notificationTemplateId: string
  isActive: boolean
}

const createMasterForm = (sortOrder = 1): MasterRuleFormState => ({
  code: "",
  label: "",
  description: "",
  sortOrder: String(sortOrder),
  isActive: true,
  isPublished: true,
})

const createJobStatusForm = (sortOrder = 1): JobStatusFormState => ({
  ...createMasterForm(sortOrder),
  colorHex: "#1B2A4A",
  nextStatuses: "",
  isTerminal: false,
})

const createUrgencyForm = (sortOrder = 1): UrgencyFormState => ({
  ...createMasterForm(sortOrder),
  surchargePercent: "",
  escalationPolicyKey: "",
})

const createSkillForm = (sortOrder = 1): SkillFormState => ({
  ...createMasterForm(sortOrder),
  certificationRequired: false,
})

const createSlaForm = (): SlaTargetFormState => ({
  key: "",
  label: "Standard",
  assignmentHours: "2",
  arrivalHours: "6",
  completionHours: "24",
  isActive: true,
})

const createEscalationForm = (): EscalationRuleFormState => ({
  key: "",
  ruleName: "Standard SLA Breach",
  triggerEvent: "sla-breach",
  thresholdMinutes: "60",
  recipientRoles: "OPS_MANAGER",
  notificationTemplateId: "",
  isActive: true,
})

// one shared empty list: a new [] on every render restarts the effects that depend on it
const NO_RECORDS: never[] = []

const TABS = [
  { id: "statuses", label: "Job statuses" },
  { id: "urgency", label: "Urgency" },
  { id: "skills", label: "Skills" },
  { id: "sla", label: "Time targets" },
  { id: "escalation", label: "Escalation" },
] as const

type TabId = (typeof TABS)[number]["id"]

const TRIGGER_EVENTS: Record<string, string> = { "sla-breach": "A time target is missed" }

const roleName = (code: string) =>
  code.toLowerCase().split("_").map((word) => (word === "ops" ? "Operations" : word.charAt(0).toUpperCase() + word.slice(1))).join(" ")

const colourOf = (value: string) => (/^#[0-9a-f]{6}$/i.test(value) ? value : "#1B2A4A")

const selectClass = "h-10 w-full rounded-[8px] border border-input bg-brand-surface px-3 text-sm font-normal text-brand-navy"

const showForm = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }))

export default function WorkflowConfigScreen() {
  const location = useLocation()
  const [tab, setTab] = React.useState<TabId>(location.pathname.endsWith("/sla") ? "sla" : "statuses")
  const [roles, setRoles] = React.useState<Role[]>([])
  const [templates, setTemplates] = React.useState<NotificationTemplate[]>([])

  React.useEffect(() => {
    roleRepository.getRoles().then(setRoles).catch(() => {})
    governanceRepository.getNotificationTemplates().then(setTemplates).catch(() => {})
  }, [])

  const {
    masterData,
    configurations,
    loadMasterData,
    saveMasterData,
    removeMasterData,
    loadConfiguration,
    saveConfiguration,
  } = useMasterData()
  const [jobStatusForm, setJobStatusForm] = React.useState<JobStatusFormState>(createJobStatusForm())
  const [urgencyForm, setUrgencyForm] = React.useState<UrgencyFormState>(createUrgencyForm())
  const [skillForm, setSkillForm] = React.useState<SkillFormState>(createSkillForm())
  const [slaForm, setSlaForm] = React.useState<SlaTargetFormState>(createSlaForm())
  const [escalationForm, setEscalationForm] = React.useState<EscalationRuleFormState>(createEscalationForm())
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)

  const jobStatuses = React.useMemo(
    () => [...(masterData["job-statuses"] || [])].sort((left, right) => left.sortOrder - right.sortOrder),
    [masterData]
  )
  const urgencyLevels = React.useMemo(
    () => [...(masterData["urgency-levels"] || [])].sort((left, right) => left.sortOrder - right.sortOrder),
    [masterData]
  )
  const skillTags = React.useMemo(
    () => [...(masterData["skill-tags"] || [])].sort((left, right) => left.sortOrder - right.sortOrder),
    [masterData]
  )
  const slaTargets = React.useMemo(
    () => [...(configurations["sla-targets"] ?? NO_RECORDS)].sort((left, right) => left.key.localeCompare(right.key)),
    [configurations]
  )
  const escalationRules = React.useMemo(
    () =>
      [...(configurations["auto-escalation-rules"] ?? NO_RECORDS)].sort((left, right) =>
        left.key.localeCompare(right.key)
      ),
    [configurations]
  )

  const resetJobStatusForm = React.useCallback((record?: (typeof jobStatuses)[number]) => {
    if (!record) {
      setJobStatusForm(createJobStatusForm(jobStatuses.length + 1))
      return
    }

    setJobStatusForm({
      id: record.id,
      code: record.code,
      label: record.label,
      description: record.description,
      sortOrder: String(record.sortOrder),
      isActive: record.isActive,
      isPublished: record.isPublished,
      colorHex: getMetadataString(record.metadata, "colorHex", "#0F172A"),
      nextStatuses: getMetadataStringList(record.metadata, "nextStatuses").join(", "),
      isTerminal: getMetadataBoolean(record.metadata, "isTerminal", false),
    })
  }, [jobStatuses])

  const resetUrgencyForm = React.useCallback((record?: (typeof urgencyLevels)[number]) => {
    if (!record) {
      setUrgencyForm(createUrgencyForm(urgencyLevels.length + 1))
      return
    }

    setUrgencyForm({
      id: record.id,
      code: record.code,
      label: record.label,
      description: record.description,
      sortOrder: String(record.sortOrder),
      isActive: record.isActive,
      isPublished: record.isPublished,
      surchargePercent: String(getMetadataNumber(record.metadata, "surchargePercent", 0) || ""),
      escalationPolicyKey: getMetadataString(record.metadata, "escalationPolicyKey"),
    })
  }, [urgencyLevels])

  const resetSkillForm = React.useCallback((record?: (typeof skillTags)[number]) => {
    if (!record) {
      setSkillForm(createSkillForm(skillTags.length + 1))
      return
    }

    setSkillForm({
      id: record.id,
      code: record.code,
      label: record.label,
      description: record.description,
      sortOrder: String(record.sortOrder),
      isActive: record.isActive,
      isPublished: record.isPublished,
      certificationRequired: getMetadataBoolean(record.metadata, "certificationRequired", false),
    })
  }, [skillTags])

  const resetSlaForm = React.useCallback((record?: (typeof slaTargets)[number]) => {
    if (!record) {
      setSlaForm(createSlaForm())
      return
    }

    setSlaForm({
      id: record.id,
      key: record.key,
      label: getMetadataString(record.metadata, "label", record.key),
      assignmentHours: String(getMetadataNumber(record.metadata, "assignmentHours", 0)),
      arrivalHours: String(getMetadataNumber(record.metadata, "arrivalHours", 0)),
      completionHours: String(getMetadataNumber(record.metadata, "completionHours", 0)),
      isActive: record.isActive,
    })
  }, [slaTargets])

  const resetEscalationForm = React.useCallback((record?: (typeof escalationRules)[number]) => {
    if (!record) {
      setEscalationForm(createEscalationForm())
      return
    }

    setEscalationForm({
      id: record.id,
      key: record.key,
      ruleName: getMetadataString(record.metadata, "ruleName", record.key),
      triggerEvent: getMetadataString(record.metadata, "triggerEvent"),
      thresholdMinutes: String(getMetadataNumber(record.metadata, "thresholdMinutes", 0)),
      recipientRoles: getMetadataStringList(record.metadata, "recipientRoles").join(", "),
      notificationTemplateId: getMetadataString(record.metadata, "notificationTemplateId"),
      isActive: record.isActive,
    })
  }, [escalationRules])

  React.useEffect(() => {
    const loadWorkflowData = async () => {
      try {
        const [loadedJobStatuses, loadedUrgencies, loadedSkills, loadedSlaTargets, loadedEscalationRules] = await Promise.all([
          loadMasterData("job-statuses"),
          loadMasterData("urgency-levels"),
          loadMasterData("skill-tags"),
          loadConfiguration("sla-targets"),
          loadConfiguration("auto-escalation-rules"),
        ])

        setJobStatusForm(createJobStatusForm(loadedJobStatuses.length + 1))
        setUrgencyForm(createUrgencyForm(loadedUrgencies.length + 1))
        setSkillForm(createSkillForm(loadedSkills.length + 1))
        if (loadedSlaTargets.length === 0) resetSlaForm()
        if (loadedEscalationRules.length === 0) resetEscalationForm()
      } catch (error) {
        console.error(error)
        toast.error("Unable to load workflow rules")
      } finally {
        setIsLoading(false)
      }
    }

    void loadWorkflowData()
  }, [loadConfiguration, loadMasterData])

  const handleSaveJobStatus = async () => {
    if (!jobStatusForm.label.trim()) {
      toast.error("Name is required")
      return
    }

    setIsSaving(true)
    try {
      await saveMasterData("job-statuses", {
        id: jobStatusForm.id,
        code: jobStatusForm.code.trim() || toSlugCode(jobStatusForm.label),
        label: jobStatusForm.label.trim(),
        description: jobStatusForm.description.trim(),
        isActive: jobStatusForm.isActive,
        isPublished: jobStatusForm.isPublished,
        sortOrder: asOptionalNumber(jobStatusForm.sortOrder),
        metadata: {
          colorHex: jobStatusForm.colorHex.trim(),
          nextStatuses: jobStatusForm.nextStatuses
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          isTerminal: jobStatusForm.isTerminal,
        },
      })
      toast.success("Job status saved")
      resetJobStatusForm()
    } catch (error) {
      console.error(error)
      toast.error("Failed to save job status")
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveUrgency = async () => {
    if (!urgencyForm.label.trim()) {
      toast.error("Name is required")
      return
    }

    setIsSaving(true)
    try {
      await saveMasterData("urgency-levels", {
        id: urgencyForm.id,
        code: urgencyForm.code.trim() || toSlugCode(urgencyForm.label),
        label: urgencyForm.label.trim(),
        description: urgencyForm.description.trim(),
        isActive: urgencyForm.isActive,
        isPublished: urgencyForm.isPublished,
        sortOrder: asOptionalNumber(urgencyForm.sortOrder),
        metadata: {
          surchargePercent: asOptionalNumber(urgencyForm.surchargePercent),
          escalationPolicyKey: urgencyForm.escalationPolicyKey.trim(),
        },
      })
      toast.success("Urgency level saved")
      resetUrgencyForm()
    } catch (error) {
      console.error(error)
      toast.error("Failed to save urgency level")
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveSkillTag = async () => {
    if (!skillForm.label.trim()) {
      toast.error("Name is required")
      return
    }

    setIsSaving(true)
    try {
      await saveMasterData("skill-tags", {
        id: skillForm.id,
        code: skillForm.code.trim() || toSlugCode(skillForm.label),
        label: skillForm.label.trim(),
        description: skillForm.description.trim(),
        isActive: skillForm.isActive,
        isPublished: skillForm.isPublished,
        sortOrder: asOptionalNumber(skillForm.sortOrder),
        metadata: {
          certificationRequired: skillForm.certificationRequired,
        },
      })
      toast.success("Skill tag saved")
      resetSkillForm()
    } catch (error) {
      console.error(error)
      toast.error("Failed to save skill tag")
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveSlaTarget = async () => {
    if (!slaForm.label.trim()) {
      toast.error("Name is required")
      return
    }

    setIsSaving(true)
    try {
      await saveConfiguration("sla-targets", {
        id: slaForm.id,
        key: slaForm.key.trim() || toSlugCode(slaForm.label),
        valueType: "json",
        isActive: slaForm.isActive,
        metadata: {
          label: slaForm.label.trim(),
          assignmentHours: asOptionalNumber(slaForm.assignmentHours),
          arrivalHours: asOptionalNumber(slaForm.arrivalHours),
          completionHours: asOptionalNumber(slaForm.completionHours),
        },
      })
      toast.success("Time target saved")
      resetSlaForm()
    } catch (error) {
      console.error(error)
      toast.error("Failed to save time target")
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveEscalationRule = async () => {
    if (!escalationForm.ruleName.trim()) {
      toast.error("Rule name is required")
      return
    }

    setIsSaving(true)
    try {
      await saveConfiguration("auto-escalation-rules", {
        id: escalationForm.id,
        key: escalationForm.key.trim() || toSlugCode(escalationForm.ruleName),
        valueType: "json",
        isActive: escalationForm.isActive,
        metadata: {
          ruleName: escalationForm.ruleName.trim(),
          triggerEvent: escalationForm.triggerEvent.trim(),
          thresholdMinutes: asOptionalNumber(escalationForm.thresholdMinutes),
          recipientRoles: escalationForm.recipientRoles
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          notificationTemplateId: escalationForm.notificationTemplateId.trim(),
        },
      })
      toast.success("Escalation rule saved")
      resetEscalationForm()
    } catch (error) {
      console.error(error)
      toast.error("Failed to save escalation rule")
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteMasterRecord = async (slug: "job-statuses" | "urgency-levels" | "skill-tags", id: string, label: string) => {
    if (!window.confirm(`Delete "${label}"? This cannot be undone.`)) return
    setIsSaving(true)
    try {
      await removeMasterData(slug, id)
      if (slug === "job-statuses") {
        resetJobStatusForm()
      } else if (slug === "urgency-levels") {
        resetUrgencyForm()
      } else {
        resetSkillForm()
      }
      toast.success("Deleted")
    } catch (error) {
      console.error(error)
      toast.error("Failed to delete record")
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <InlineLoader />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Workflow Rules</h1>
        <p className="text-sm text-brand-muted">
          Job statuses, urgency, skills, time targets and who is told when a job is late.
        </p>
      </div>

      <SectionTabs tabs={[...TABS]} value={tab} onChange={setTab} />

      <div className="max-w-3xl">
        {tab === "statuses" && (
        <AdminCard className="p-4 sm:p-6 space-y-5">
          <SectionHeader title="Job statuses" icon={<GitBranchPlus size={18} />} />
          <div className="space-y-3">
            {jobStatuses.length === 0 && <p className="text-sm text-brand-muted">None yet.</p>}
            {jobStatuses.map((status) => (
              <div key={status.id} className="rounded-2xl border border-border p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-brand-navy">{status.label}</p>
                    
                  </div>
                  <StatusBadge status={status.isActive ? "completed" : "cancelled"}>
                    {status.isActive ? "active" : "inactive"}
                  </StatusBadge>
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-brand-navy">
                  <span>Next: {getMetadataStringList(status.metadata, "nextStatuses").map((code) => jobStatuses.find((item) => item.code === code)?.label ?? code).join(", ") || "None"}</span>
                  <span className="size-4 rounded-full border border-border" style={{ backgroundColor: getMetadataString(status.metadata, "colorHex", "#1B2A4A") }} />
                  <span>{getMetadataBoolean(status.metadata, "isTerminal", false) ? "Final step" : ""}</span>
                </div>
                <div className="mt-3 flex gap-2">
                  <AdminButton type="button" variant="secondary" size="sm" onClick={() => { resetJobStatusForm(status); showForm("form-statuses") }}>
                    Edit
                  </AdminButton>
                  <AdminButton type="button" variant="destructive" size="sm" className="ml-auto" onClick={() => void handleDeleteMasterRecord("job-statuses", status.id, status.label)} iconLeft={<Trash2 size={14} />}>
                    Delete
                  </AdminButton>
                </div>
              </div>
            ))}
          </div>
          <div id="form-statuses" className="scroll-mt-20 border-t border-border pt-4">
            <h3 className="text-sm font-bold text-brand-navy">{jobStatusForm.id ? "Edit" : "Add new (not saved yet)"}</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <AdminTextField required label="Name" value={jobStatusForm.label} onChange={(event) => setJobStatusForm((current) => ({ ...current, label: event.target.value }))} />
            <AdminTextField label="Description" value={jobStatusForm.description} onChange={(event) => setJobStatusForm((current) => ({ ...current, description: event.target.value }))} />
            <AdminTextField label="List position" helperText="Lower numbers are listed first" type="number" value={jobStatusForm.sortOrder} onChange={(event) => setJobStatusForm((current) => ({ ...current, sortOrder: event.target.value }))} />
            <label className="space-y-1.5 text-xs font-semibold text-brand-muted">
              Colour
              <input type="color" value={colourOf(jobStatusForm.colorHex)} onChange={(event) => setJobStatusForm((current) => ({ ...current, colorHex: event.target.value }))} className="block h-10 w-20 cursor-pointer rounded-[8px] border border-input" />
            </label>
            <fieldset className="md:col-span-2">
              <legend className="text-xs font-semibold text-brand-muted">Can move next to</legend>
              <div className="flex flex-wrap gap-x-4">
                {jobStatuses.filter((item) => item.id !== jobStatusForm.id).map((item) => {
                  const picked = parseCsvList(jobStatusForm.nextStatuses)
                  return (
                    <label key={item.id} className="inline-flex min-h-11 items-center gap-2 text-sm text-brand-navy">
                      <input type="checkbox" className="size-4" checked={picked.includes(item.code)} onChange={() => setJobStatusForm((current) => ({ ...current, nextStatuses: (picked.includes(item.code) ? picked.filter((code) => code !== item.code) : [...picked, item.code]).join(", ") }))} />
                      {item.label}
                    </label>
                  )
                })}
                {jobStatuses.length === 0 && <p className="text-sm text-brand-muted">Add statuses first.</p>}
              </div>
            </fieldset>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" checked={jobStatusForm.isActive} onChange={(event) => setJobStatusForm((current) => ({ ...current, isActive: event.target.checked }))} />
              Active
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" checked={jobStatusForm.isPublished} onChange={(event) => setJobStatusForm((current) => ({ ...current, isPublished: event.target.checked }))} />
              Published
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" checked={jobStatusForm.isTerminal} onChange={(event) => setJobStatusForm((current) => ({ ...current, isTerminal: event.target.checked }))} />
              Final step
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            <AdminButton onClick={handleSaveJobStatus} isLoading={isSaving} iconLeft={<Save size={18} />}>
              {jobStatusForm.id ? "Update Status" : "Create Status"}
            </AdminButton>
            <AdminButton type="button" variant="secondary" onClick={() => resetJobStatusForm()}>
              Clear
            </AdminButton>
          </div>
        </AdminCard>
        )}

        {tab === "urgency" && (
        <AdminCard className="p-4 sm:p-6 space-y-5">
          <SectionHeader title="Urgency Levels" icon={<Siren size={18} />} />
          <div className="space-y-3">
            {urgencyLevels.length === 0 && <p className="text-sm text-brand-muted">None yet.</p>}
            {urgencyLevels.map((urgency) => (
              <div key={urgency.id} className="rounded-2xl border border-border p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-brand-navy">{urgency.label}</p>
                    
                  </div>
                  <StatusBadge status={urgency.isActive ? "completed" : "cancelled"}>
                    {urgency.isActive ? "active" : "inactive"}
                  </StatusBadge>
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-brand-navy">
                  <span>Surcharge: {getMetadataNumber(urgency.metadata, "surchargePercent", 0)}%</span>
                  <span>Escalation: {getMetadataString(escalationRules.find((rule) => rule.key === getMetadataString(urgency.metadata, "escalationPolicyKey"))?.metadata ?? {}, "ruleName", "Not linked")}</span>
                </div>
                <div className="mt-3 flex gap-2">
                  <AdminButton type="button" variant="secondary" size="sm" onClick={() => { resetUrgencyForm(urgency); showForm("form-urgency") }}>
                    Edit
                  </AdminButton>
                  <AdminButton type="button" variant="destructive" size="sm" className="ml-auto" onClick={() => void handleDeleteMasterRecord("urgency-levels", urgency.id, urgency.label)} iconLeft={<Trash2 size={14} />}>
                    Delete
                  </AdminButton>
                </div>
              </div>
            ))}
          </div>
          <div id="form-urgency" className="scroll-mt-20 border-t border-border pt-4">
            <h3 className="text-sm font-bold text-brand-navy">{urgencyForm.id ? "Edit" : "Add new (not saved yet)"}</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <AdminTextField required label="Name" value={urgencyForm.label} onChange={(event) => setUrgencyForm((current) => ({ ...current, label: event.target.value }))} />
            <AdminTextField label="Description" value={urgencyForm.description} onChange={(event) => setUrgencyForm((current) => ({ ...current, description: event.target.value }))} />
            <AdminTextField label="List position" helperText="Lower numbers are listed first" type="number" value={urgencyForm.sortOrder} onChange={(event) => setUrgencyForm((current) => ({ ...current, sortOrder: event.target.value }))} />
            <AdminTextField label="Extra charge (%)" helperText="Extra charge as a percentage" type="number" value={urgencyForm.surchargePercent} onChange={(event) => setUrgencyForm((current) => ({ ...current, surchargePercent: event.target.value }))} />
            <label className="space-y-1.5 text-xs font-semibold text-brand-muted">
              Escalation rule
              <select value={urgencyForm.escalationPolicyKey} onChange={(event) => setUrgencyForm((current) => ({ ...current, escalationPolicyKey: event.target.value }))} className={selectClass}>
                <option value="">None</option>
                {escalationRules.map((rule) => <option key={rule.id} value={rule.key}>{getMetadataString(rule.metadata, "ruleName", rule.key)}</option>)}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" checked={urgencyForm.isActive} onChange={(event) => setUrgencyForm((current) => ({ ...current, isActive: event.target.checked }))} />
              Active
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" checked={urgencyForm.isPublished} onChange={(event) => setUrgencyForm((current) => ({ ...current, isPublished: event.target.checked }))} />
              Published
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            <AdminButton onClick={handleSaveUrgency} isLoading={isSaving} iconLeft={<Save size={18} />}>
              {urgencyForm.id ? "Update Urgency" : "Create Urgency"}
            </AdminButton>
            <AdminButton type="button" variant="secondary" onClick={() => resetUrgencyForm()}>
              Clear
            </AdminButton>
          </div>
        </AdminCard>
        )}

        {tab === "skills" && (
        <AdminCard className="p-4 sm:p-6 space-y-5">
          <SectionHeader title="Technician skills" icon={<Wrench size={18} />} />
          <div className="space-y-3">
            {skillTags.length === 0 && <p className="text-sm text-brand-muted">None yet.</p>}
            {skillTags.map((skill) => (
              <div key={skill.id} className="rounded-2xl border border-border p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-brand-navy">{skill.label}</p>
                    
                  </div>
                  <StatusBadge status={skill.isActive ? "completed" : "cancelled"}>
                    {skill.isActive ? "active" : "inactive"}
                  </StatusBadge>
                </div>
                <div className="mt-3 text-xs text-brand-navy">
                  {getMetadataBoolean(skill.metadata, "certificationRequired", false)
                    ? "Certificate needed"
                    : "Certificate not needed"}
                </div>
                <div className="mt-3 flex gap-2">
                  <AdminButton type="button" variant="secondary" size="sm" onClick={() => { resetSkillForm(skill); showForm("form-skills") }}>
                    Edit
                  </AdminButton>
                  <AdminButton type="button" variant="destructive" size="sm" className="ml-auto" onClick={() => void handleDeleteMasterRecord("skill-tags", skill.id, skill.label)} iconLeft={<Trash2 size={14} />}>
                    Delete
                  </AdminButton>
                </div>
              </div>
            ))}
          </div>
          <div id="form-skills" className="scroll-mt-20 border-t border-border pt-4">
            <h3 className="text-sm font-bold text-brand-navy">{skillForm.id ? "Edit" : "Add new (not saved yet)"}</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <AdminTextField required label="Name" value={skillForm.label} onChange={(event) => setSkillForm((current) => ({ ...current, label: event.target.value }))} />
            <AdminTextField label="Description" value={skillForm.description} onChange={(event) => setSkillForm((current) => ({ ...current, description: event.target.value }))} />
            <AdminTextField label="List position" helperText="Lower numbers are listed first" type="number" value={skillForm.sortOrder} onChange={(event) => setSkillForm((current) => ({ ...current, sortOrder: event.target.value }))} />
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" checked={skillForm.isActive} onChange={(event) => setSkillForm((current) => ({ ...current, isActive: event.target.checked }))} />
              Active
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" checked={skillForm.isPublished} onChange={(event) => setSkillForm((current) => ({ ...current, isPublished: event.target.checked }))} />
              Published
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" checked={skillForm.certificationRequired} onChange={(event) => setSkillForm((current) => ({ ...current, certificationRequired: event.target.checked }))} />
              Certificate needed
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            <AdminButton onClick={handleSaveSkillTag} isLoading={isSaving} iconLeft={<Save size={18} />}>
              {skillForm.id ? "Update Skill Tag" : "Create Skill Tag"}
            </AdminButton>
            <AdminButton type="button" variant="secondary" onClick={() => resetSkillForm()}>
              Clear
            </AdminButton>
          </div>
        </AdminCard>
        )}

        {tab === "sla" && (
          <AdminCard className="p-4 sm:p-6 space-y-5">
            <SectionHeader title="Time targets" icon={<ShieldCheck size={18} />} />
            <div className="space-y-3">
            {slaTargets.length === 0 && <p className="text-sm text-brand-muted">None yet.</p>}
              {slaTargets.map((target) => (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => { resetSlaForm(target); showForm("form-sla") }}
                  className="w-full rounded-2xl border border-border p-4 text-left transition-all hover:border-brand-gold"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-brand-navy">
                        {getMetadataString(target.metadata, "label", target.key)}
                      </p>
                      
                    </div>
                    <StatusBadge status={target.isActive ? "completed" : "cancelled"}>
                      {target.isActive ? "active" : "inactive"}
                    </StatusBadge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-brand-navy">
                    <span>Assign: {getMetadataNumber(target.metadata, "assignmentHours", 0)}h</span>
                    <span>Arrival: {getMetadataNumber(target.metadata, "arrivalHours", 0)}h</span>
                    <span>Completion: {getMetadataNumber(target.metadata, "completionHours", 0)}h</span>
                  </div>
                </button>
              ))}
            </div>
          <div id="form-sla" className="scroll-mt-20 border-t border-border pt-4">
            <h3 className="text-sm font-bold text-brand-navy">{slaForm.id ? "Edit" : "Add new (not saved yet)"}</h3>
          </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <AdminTextField required label="Name" value={slaForm.label} onChange={(event) => setSlaForm((current) => ({ ...current, label: event.target.value }))} />
              <AdminTextField label="Assign within (hours)" helperText="Hours allowed to assign a technician" type="number" value={slaForm.assignmentHours} onChange={(event) => setSlaForm((current) => ({ ...current, assignmentHours: event.target.value }))} />
              <AdminTextField label="Arrive within (hours)" helperText="Hours allowed to reach the customer" type="number" value={slaForm.arrivalHours} onChange={(event) => setSlaForm((current) => ({ ...current, arrivalHours: event.target.value }))} />
              <AdminTextField label="Finish within (hours)" helperText="Hours allowed to finish the work" type="number" value={slaForm.completionHours} onChange={(event) => setSlaForm((current) => ({ ...current, completionHours: event.target.value }))} />
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" checked={slaForm.isActive} onChange={(event) => setSlaForm((current) => ({ ...current, isActive: event.target.checked }))} />
              Active target
            </label>
            <div className="flex flex-wrap gap-3">
              <AdminButton onClick={handleSaveSlaTarget} isLoading={isSaving} iconLeft={<Save size={18} />}>
                {slaForm.id ? "Save changes" : "Add time target"}
              </AdminButton>
              <AdminButton type="button" variant="secondary" onClick={() => resetSlaForm()}>
                Clear
              </AdminButton>
            </div>
          </AdminCard>
        )}

        {tab === "escalation" && (
          <AdminCard className="p-4 sm:p-6 space-y-5">
            <SectionHeader title="Escalation rules" icon={<AlertTriangle size={18} />} />
            <div className="space-y-3">
            {escalationRules.length === 0 && <p className="text-sm text-brand-muted">None yet.</p>}
              {escalationRules.map((rule) => (
                <button
                  key={rule.id}
                  type="button"
                  onClick={() => { resetEscalationForm(rule); showForm("form-escalation") }}
                  className="w-full rounded-2xl border border-border p-4 text-left transition-all hover:border-brand-gold"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-brand-navy">
                        {getMetadataString(rule.metadata, "ruleName", rule.key)}
                      </p>
                      
                    </div>
                    <StatusBadge status={rule.isActive ? "completed" : "cancelled"}>
                      {rule.isActive ? "active" : "inactive"}
                    </StatusBadge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-brand-navy">
                    <span>When: {TRIGGER_EVENTS[getMetadataString(rule.metadata, "triggerEvent")] ?? getMetadataString(rule.metadata, "triggerEvent", "Not set")}</span>
                    <span>After {getMetadataNumber(rule.metadata, "thresholdMinutes", 0)} minutes</span>
                    <span>Tell: {getMetadataStringList(rule.metadata, "recipientRoles").map(roleName).join(", ") || "Nobody"}</span>
                  </div>
                </button>
              ))}
            </div>
          <div id="form-escalation" className="scroll-mt-20 border-t border-border pt-4">
            <h3 className="text-sm font-bold text-brand-navy">{escalationForm.id ? "Edit" : "Add new (not saved yet)"}</h3>
          </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <AdminTextField required label="Rule Name" value={escalationForm.ruleName} onChange={(event) => setEscalationForm((current) => ({ ...current, ruleName: event.target.value }))} />
              <label className="space-y-1.5 text-xs font-semibold text-brand-muted">
                When this happens
                <select value={escalationForm.triggerEvent} onChange={(event) => setEscalationForm((current) => ({ ...current, triggerEvent: event.target.value }))} className={selectClass}>
                  {Array.from(new Set([...Object.keys(TRIGGER_EVENTS), ...escalationRules.map((rule) => getMetadataString(rule.metadata, "triggerEvent")), escalationForm.triggerEvent])).filter(Boolean).map((value) => (
                    <option key={value} value={value}>{TRIGGER_EVENTS[value] ?? value}</option>
                  ))}
                </select>
              </label>
              <AdminTextField label="After how many minutes" type="number" value={escalationForm.thresholdMinutes} onChange={(event) => setEscalationForm((current) => ({ ...current, thresholdMinutes: event.target.value }))} />
              <fieldset className="md:col-span-2">
                <legend className="text-xs font-semibold text-brand-muted">Who to tell</legend>
                <div className="flex flex-wrap gap-x-4">
                  {Array.from(new Set([...Object.values(UserRole).filter((code) => roles.some((role) => role.name.replace(/[^a-z]/gi, "").toLowerCase() === roleName(code).replace(/[^a-z]/gi, "").toLowerCase())), ...parseCsvList(escalationForm.recipientRoles)])).map((code) => {
                    const picked = parseCsvList(escalationForm.recipientRoles)
                    return (
                      <label key={code} className="inline-flex min-h-11 items-center gap-2 text-sm text-brand-navy">
                        <input type="checkbox" className="size-4" checked={picked.includes(code)} onChange={() => setEscalationForm((current) => ({ ...current, recipientRoles: (picked.includes(code) ? picked.filter((item) => item !== code) : [...picked, code]).join(", ") }))} />
                        {roleName(code)}
                      </label>
                    )
                  })}
                </div>
              </fieldset>
              <label className="space-y-1.5 text-xs font-semibold text-brand-muted">
                Message to send
                <select value={escalationForm.notificationTemplateId} onChange={(event) => setEscalationForm((current) => ({ ...current, notificationTemplateId: event.target.value }))} className={selectClass}>
                  <option value="">None</option>
                  {templates.map((template) => <option key={template.id} value={String(template.id)}>{template.triggerEvent} ({template.channel})</option>)}
                  {escalationForm.notificationTemplateId && !templates.some((template) => String(template.id) === escalationForm.notificationTemplateId) && (
                    <option value={escalationForm.notificationTemplateId}>Saved message {escalationForm.notificationTemplateId}</option>
                  )}
                </select>
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" checked={escalationForm.isActive} onChange={(event) => setEscalationForm((current) => ({ ...current, isActive: event.target.checked }))} />
              Active rule
            </label>
            <div className="flex flex-wrap gap-3">
              <AdminButton onClick={handleSaveEscalationRule} isLoading={isSaving} iconLeft={<Save size={18} />}>
                {escalationForm.id ? "Update Rule" : "Create Rule"}
              </AdminButton>
              <AdminButton type="button" variant="secondary" onClick={() => resetEscalationForm()}>
                Clear
              </AdminButton>
            </div>
          </AdminCard>
        )}
      </div>
    </div>
  )
}
