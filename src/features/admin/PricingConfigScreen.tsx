/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { useLocation } from "react-router-dom"
import { Save } from "lucide-react"
import { toast } from "sonner"
import { InlineLoader } from "@/components/shared/Layout"
import { AdminCard } from "@/components/shared/Cards"
import { AdminButton } from "@/components/shared/AdminButton"
import { AdminTextField } from "@/components/shared/AdminTextField"
import { StatusBadge } from "@/components/shared/Badges"
import { ConfirmationDialog } from "@/components/shared/ConfirmationDialog"
import { useRBAC } from "@/core/auth/RBACProvider"
import { useMasterData } from "@/core/master-data/MasterDataProvider"
import type { ConfigurationRecord } from "@/core/network/master-data-repository"
import { serviceCatalogRepository } from "@/core/network/service-catalog-repository"
import { asOptionalNumber, formatCurrency, getMetadataNumber, getMetadataString, getMetadataStringList, toSlugCode } from "./configuration-utils"
import { SectionTabs } from "./SectionTabs"

interface ServiceRow {
  code: string
  label: string
}

const DEFAULT_TONNAGE_COLUMNS = ["1.0 Ton", "1.5 Ton", "2.0 Ton"]

const TABS = [
  { id: "prices", label: "Service prices" },
  { id: "plans", label: "AMC plans" },
  { id: "terms", label: "Payment terms" },
  { id: "warranty", label: "Warranty" },
] as const

const FREQUENCIES = [
  { value: "monthly", label: "Every month" },
  { value: "quarterly", label: "Every 3 months" },
  { value: "half-yearly", label: "Every 6 months" },
  { value: "yearly", label: "Once a year" },
]

const emptyPlan = { id: undefined as string | undefined, key: "", planName: "", visitsPerYear: "", frequency: "quarterly", price: "", validityMonths: "", benefits: "", isActive: true }
const emptyTerms = { id: undefined as string | undefined, key: "", label: "", dueDays: "", lateFeePercent: "", reminderDays: "", isActive: true }
const emptyWarranty = { id: undefined as string | undefined, key: "", serviceTypeCode: "", durationMonths: "", isActive: true }

const planForm = (record?: ConfigurationRecord): typeof emptyPlan =>
  record
    ? {
        id: record.id,
        key: record.key,
        planName: getMetadataString(record.metadata, "planName", record.key),
        visitsPerYear: String(getMetadataNumber(record.metadata, "visitsPerYear", 0)),
        frequency: getMetadataString(record.metadata, "frequency"),
        price: String(getMetadataNumber(record.metadata, "price", 0)),
        validityMonths: String(getMetadataNumber(record.metadata, "validityMonths", 0)),
        benefits: getMetadataStringList(record.metadata, "featureMatrix").join(", "),
        isActive: record.isActive,
      }
    : emptyPlan

// Reminders are stored as "T+3"; the form shows only the number of days.
const reminderDays = (record: ConfigurationRecord) =>
  getMetadataStringList(record.metadata, "reminderSchedule").map((item) => item.replace(/^T\+/i, "")).join(", ")

const termsForm = (record?: ConfigurationRecord): typeof emptyTerms =>
  record
    ? {
        id: record.id,
        key: record.key,
        label: getMetadataString(record.metadata, "label", record.key),
        dueDays: String(getMetadataNumber(record.metadata, "dueDays", 0)),
        lateFeePercent: String(getMetadataNumber(record.metadata, "lateFeePercent", 0)),
        reminderDays: reminderDays(record),
        isActive: record.isActive,
      }
    : emptyTerms

const warrantyForm = (record?: ConfigurationRecord): typeof emptyWarranty =>
  record
    ? {
        id: record.id,
        key: record.key,
        serviceTypeCode: getMetadataString(record.metadata, "serviceTypeCode"),
        durationMonths: String(getMetadataNumber(record.metadata, "durationMonths", 0)),
        isActive: record.isActive,
      }
    : emptyWarranty

const selectClass = "h-11 w-full rounded-[8px] border border-input bg-brand-surface px-3 text-sm font-normal text-brand-navy"

// one shared empty list: a new [] on every render restarts the effects that depend on it
const NO_RECORDS: never[] = []

function ActiveCheck({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="inline-flex min-h-11 items-center gap-2 text-sm text-brand-navy">
      <input type="checkbox" className="size-4" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  )
}

function SavedRecord({ title, detail, isActive, selected, onSelect }: { key?: string; title: string; detail: string; isActive: boolean; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`w-full rounded-[12px] border p-4 text-left hover:border-brand-gold ${selected ? "border-brand-gold" : "border-border"}`}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 break-words text-sm font-bold text-brand-navy">{title}</span>
        <StatusBadge status={isActive ? "completed" : "cancelled"}>{isActive ? "active" : "inactive"}</StatusBadge>
      </span>
      <span className="mt-1 block break-words text-xs text-brand-navy">{detail}</span>
    </button>
  )
}

export default function PricingConfigScreen() {
  const { allows } = useRBAC()
  const canManage = allows("configuration.manage")
  const { pathname } = useLocation()
  const { masterData, configurations, loadMasterData, loadConfiguration, saveConfiguration } = useMasterData()
  const [tab, setTab] = React.useState<(typeof TABS)[number]["id"]>(pathname.endsWith("/amc") ? "plans" : "prices")
  const [services, setServices] = React.useState<ServiceRow[]>([])
  const [zoneCode, setZoneCode] = React.useState("")
  const [equipmentType, setEquipmentType] = React.useState("Split AC")
  const [edits, setEdits] = React.useState<Record<string, string>>({})
  const [plan, setPlan] = React.useState(emptyPlan)
  const [terms, setTerms] = React.useState(emptyTerms)
  const [warranty, setWarranty] = React.useState(emptyWarranty)
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)
  const [unpricedToConfirm, setUnpricedToConfirm] = React.useState(0)

  const zones = React.useMemo(
    () => [...(masterData["zones"] || [])].sort((left, right) => left.sortOrder - right.sortOrder),
    [masterData]
  )
  const pricingRecords = configurations["pricing-matrix"] ?? NO_RECORDS
  const amcPlans = configurations["amc-plans"] ?? NO_RECORDS
  const paymentTerms = configurations["payment-terms"] ?? NO_RECORDS
  const warrantyPeriods = configurations["warranty-periods"] ?? NO_RECORDS

  const tonnageColumns = React.useMemo(() => {
    const values = pricingRecords.map((record) => getMetadataString(record.metadata, "tonnage")).filter(Boolean)
    return Array.from(new Set(values.length > 0 ? values : DEFAULT_TONNAGE_COLUMNS)).sort()
  }, [pricingRecords])

  const equipmentTypes = React.useMemo(() => {
    const values = pricingRecords.map((record) => getMetadataString(record.metadata, "equipmentType")).filter(Boolean)
    return Array.from(new Set(values.length > 0 ? values : ["Split AC"]))
  }, [pricingRecords])

  React.useEffect(() => {
    const load = async () => {
      try {
        const [catalog, loadedZones, , loadedPlans, loadedTerms, loadedWarranty] = await Promise.all([
          // the same services the Service Catalog shows
          serviceCatalogRepository.getCatalog(),
          loadMasterData("zones"),
          loadConfiguration("pricing-matrix"),
          loadConfiguration("amc-plans"),
          loadConfiguration("payment-terms"),
          loadConfiguration("warranty-periods"),
        ])

        setServices(
          catalog.services
            .filter((service) => service.isActive)
            .sort((left, right) => left.serviceName.localeCompare(right.serviceName))
            .map((service) => ({ code: service.serviceCode, label: service.serviceName }))
        )
        setZoneCode(loadedZones[0]?.code || "")
        setPlan(planForm(loadedPlans[0]))
        setTerms(termsForm(loadedTerms[0]))
        setWarranty(warrantyForm(loadedWarranty[0]))
      } catch (error) {
        console.error(error)
        toast.error("Unable to load pricing settings")
      } finally {
        setIsLoading(false)
      }
    }

    void load()
  }, [loadConfiguration, loadMasterData])

  React.useEffect(() => setEdits({}), [zoneCode, equipmentType])

  const findPrice = (serviceCode: string, tonnage: string) =>
    pricingRecords.find((record) =>
      getMetadataString(record.metadata, "serviceTypeCode") === serviceCode &&
      getMetadataString(record.metadata, "zoneCode") === zoneCode &&
      getMetadataString(record.metadata, "equipmentType") === equipmentType &&
      getMetadataString(record.metadata, "tonnage") === tonnage
    )

  const cells = services.flatMap((service) =>
    tonnageColumns.map((tonnage) => {
      const key = `${service.code}|${tonnage}`
      const record = findPrice(service.code, tonnage)
      const stored = record ? getMetadataNumber(record.metadata, "price", 0) : 0
      const value = edits[key] ?? (stored > 0 ? String(stored) : "")
      return { key, service, tonnage, record, stored, value, price: asOptionalNumber(value) }
    })
  )
  const pricedCount = cells.filter((cell) => cell.price > 0).length
  // Only what the user changed is saved, so an unpriced box never writes a zero.
  const changed = cells.filter((cell) => edits[cell.key] !== undefined && (cell.price !== cell.stored || (!cell.record && cell.value.trim() !== "")))

  const save = async (work: () => Promise<void>, saved: string, failed: string) => {
    setIsSaving(true)
    try {
      await work()
      toast.success(saved)
    } catch (error) {
      console.error(error)
      toast.error(failed)
    } finally {
      setIsSaving(false)
    }
  }

  const savePrices = () => {
    setUnpricedToConfirm(0)
    return save(async () => {
      await Promise.all(
        changed.map(({ service, tonnage, record, price }) =>
          saveConfiguration("pricing-matrix", {
            id: record?.id,
            key: record?.key || `${service.code}-${toSlugCode(equipmentType)}-${toSlugCode(tonnage)}-${zoneCode}`,
            valueType: "json",
            isActive: true,
            metadata: { serviceTypeCode: service.code, serviceTypeLabel: service.label, equipmentType, tonnage, zoneCode, price },
          })
        )
      )
      setEdits({})
    }, "Prices saved", "Could not save the prices")
  }

  const handleSavePrices = () => {
    if (!zoneCode) return toast.error("Select a zone first")
    if (changed.length === 0) return toast.info("No price was changed")
    if (changed.some((cell) => cell.price < 0)) return toast.error("A price cannot be less than zero")
    const unpriced = changed.filter((cell) => cell.price === 0).length
    if (unpriced > 0) return setUnpricedToConfirm(unpriced)
    void savePrices()
  }

  const handleSavePlan = () => {
    if (!plan.planName.trim() || !(asOptionalNumber(plan.price) > 0) || !(asOptionalNumber(plan.visitsPerYear) > 0)) {
      return toast.error("Enter the plan name, visits a year and price")
    }
    void save(async () => {
      const record = await saveConfiguration("amc-plans", {
        id: plan.id,
        key: plan.key || toSlugCode(plan.planName),
        valueType: "json",
        isActive: plan.isActive,
        metadata: {
          planName: plan.planName.trim(),
          visitsPerYear: asOptionalNumber(plan.visitsPerYear),
          frequency: plan.frequency,
          price: asOptionalNumber(plan.price),
          validityMonths: asOptionalNumber(plan.validityMonths),
          featureMatrix: plan.benefits.split(",").map((item) => item.trim()).filter(Boolean),
        },
      })
      setPlan(planForm(record))
    }, "AMC plan saved", "Could not save the AMC plan")
  }

  const handleSaveTerms = () => {
    if (!terms.label.trim() || terms.dueDays.trim() === "") {
      return toast.error("Enter the name and the days to pay")
    }
    void save(async () => {
      const record = await saveConfiguration("payment-terms", {
        id: terms.id,
        key: terms.key || toSlugCode(terms.label),
        valueType: "json",
        isActive: terms.isActive,
        metadata: {
          label: terms.label.trim(),
          dueDays: asOptionalNumber(terms.dueDays),
          lateFeePercent: asOptionalNumber(terms.lateFeePercent),
          reminderSchedule: terms.reminderDays
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
            .map((item) => (/^\d+$/.test(item) ? `T+${item}` : item)),
        },
      })
      setTerms(termsForm(record))
    }, "Payment terms saved", "Could not save the payment terms")
  }

  const handleSaveWarranty = () => {
    if (!warranty.serviceTypeCode || !(asOptionalNumber(warranty.durationMonths) > 0)) {
      return toast.error("Select a service and enter the months")
    }
    // one warranty per service: a new entry for the same service replaces it
    const existing = warrantyPeriods.find((record) => getMetadataString(record.metadata, "serviceTypeCode") === warranty.serviceTypeCode)
    void save(async () => {
      const record = await saveConfiguration("warranty-periods", {
        id: warranty.id || existing?.id,
        key: warranty.key || existing?.key || warranty.serviceTypeCode,
        valueType: "json",
        isActive: warranty.isActive,
        metadata: {
          serviceTypeCode: warranty.serviceTypeCode,
          durationMonths: asOptionalNumber(warranty.durationMonths),
        },
      })
      setWarranty(warrantyForm(record))
    }, "Warranty saved", "Could not save the warranty")
  }

  const serviceName = (code: string) => services.find((service) => service.code === code)?.label || "Service no longer listed"

  if (isLoading) {
    return <InlineLoader />
  }

  const formTitle = (id: string | undefined, noun: string) => (
    <h3 className="border-t border-border pt-4 text-sm font-bold text-brand-navy">
      {id ? `Edit ${noun} (saved)` : `New ${noun} (not saved yet)`}
    </h3>
  )

  const formButtons = (label: string, onSave: () => void, onNew: () => void) => (
    <div className="flex flex-wrap gap-3">
      {canManage && (
        <AdminButton size="lg" className="px-5" onClick={onSave} isLoading={isSaving} iconLeft={<Save size={18} />}>
          {label}
        </AdminButton>
      )}
      <AdminButton size="lg" className="px-5" type="button" variant="secondary" onClick={onNew}>
        Start a new one
      </AdminButton>
    </div>
  )

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Pricing, AMC and Warranty</h1>
        <p className="text-sm text-brand-muted">Service prices, maintenance plans, payment terms and warranty.</p>
      </div>

      <SectionTabs tabs={[...TABS]} value={tab} onChange={setTab} />

      {tab === "prices" && (
        <div className="max-w-4xl space-y-4">
          <AdminCard className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs font-semibold text-brand-muted">
                Zone
                <select value={zoneCode} onChange={(event) => setZoneCode(event.target.value)} className={selectClass}>
                  {zones.map((zone) => <option key={zone.id} value={zone.code}>{zone.label}</option>)}
                </select>
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-brand-muted">
                AC type
                <select value={equipmentType} onChange={(event) => setEquipmentType(event.target.value)} className={selectClass}>
                  {equipmentTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </label>
            </div>
            <p className="text-sm text-brand-navy">Prices are in ₹. An empty box means the service is not priced.</p>
            {services.length === 0 && (
              <p className="text-sm text-brand-muted">There are no active services. Add them in the Service Catalog first.</p>
            )}
            {services.map((service) => (
              <fieldset key={service.code} className="border-t border-border pt-3">
                <legend className="sr-only">{service.label}</legend>
                <p aria-hidden="true" className="break-words text-sm font-bold text-brand-navy">{service.label}</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {cells.filter((cell) => cell.service.code === service.code).map((cell) => (
                    <label key={cell.key} className="min-w-0 space-y-1 text-xs font-semibold text-brand-muted">
                      {cell.tonnage}
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        disabled={!canManage}
                        value={cell.value}
                        placeholder="Not priced"
                        onChange={(event) => setEdits((current) => ({ ...current, [cell.key]: event.target.value }))}
                        className="h-11 w-full min-w-0 rounded-[8px] border border-input bg-brand-surface px-2 text-sm font-bold text-brand-navy placeholder:text-xs placeholder:font-normal placeholder:text-muted-foreground"
                      />
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </AdminCard>
          {canManage && services.length > 0 && (
            <div className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border bg-white p-4 shadow-lg md:bottom-4">
              <p className="text-sm font-bold text-brand-navy">
                {pricedCount} of {cells.length} prices set
                {changed.length > 0 && <span className="block text-xs font-normal text-brand-muted">{changed.length} changed, not saved yet</span>}
              </p>
              <AdminButton size="lg" className="px-5" onClick={handleSavePrices} isLoading={isSaving} iconLeft={<Save size={18} />}>
                Save Prices
              </AdminButton>
            </div>
          )}
        </div>
      )}

      {tab === "plans" && (
        <AdminCard className="max-w-3xl p-4 sm:p-6 space-y-4">
          {amcPlans.length === 0 && <p className="text-sm text-brand-muted">No AMC plan saved yet.</p>}
          {amcPlans.map((record) => (
            <SavedRecord
              key={record.id}
              title={getMetadataString(record.metadata, "planName", record.key)}
              detail={`${getMetadataNumber(record.metadata, "visitsPerYear", 0)} visits a year, ${formatCurrency(getMetadataNumber(record.metadata, "price", 0))}`}
              isActive={record.isActive}
              selected={plan.id === record.id}
              onSelect={() => setPlan(planForm(record))}
            />
          ))}
          {formTitle(plan.id, "plan")}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <AdminTextField label="Plan name" required maxLength={64} value={plan.planName} onChange={(event) => setPlan((current) => ({ ...current, planName: event.target.value }))} />
            <AdminTextField label="Plan price" required type="number" min={0} prefixIcon={<span className="text-sm">₹</span>} value={plan.price} onChange={(event) => setPlan((current) => ({ ...current, price: event.target.value }))} />
            <AdminTextField label="Visits a year" required type="number" min={0} placeholder="e.g. 4" value={plan.visitsPerYear} onChange={(event) => setPlan((current) => ({ ...current, visitsPerYear: event.target.value }))} />
            <label className="space-y-1.5 text-xs font-semibold text-brand-muted">
              How often
              <select value={plan.frequency} onChange={(event) => setPlan((current) => ({ ...current, frequency: event.target.value }))} className={selectClass}>
                {FREQUENCIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                {plan.frequency && !FREQUENCIES.some((item) => item.value === plan.frequency) && <option value={plan.frequency}>{plan.frequency}</option>}
              </select>
            </label>
            <AdminTextField label="Valid for (months)" type="number" min={0} placeholder="e.g. 12" value={plan.validityMonths} onChange={(event) => setPlan((current) => ({ ...current, validityMonths: event.target.value }))} />
            <div className="md:col-span-2">
              <AdminTextField label="What is included" placeholder="e.g. Filter cleaning, Gas check" helperText="Separate each benefit with a comma" value={plan.benefits} onChange={(event) => setPlan((current) => ({ ...current, benefits: event.target.value }))} />
            </div>
          </div>
          <ActiveCheck label="Active" checked={plan.isActive} onChange={(isActive) => setPlan((current) => ({ ...current, isActive }))} />
          {formButtons("Save Plan", handleSavePlan, () => setPlan(emptyPlan))}
        </AdminCard>
      )}

      {tab === "terms" && (
        <AdminCard className="max-w-3xl p-4 sm:p-6 space-y-4">
          {paymentTerms.length === 0 && <p className="text-sm text-brand-muted">No payment terms saved yet.</p>}
          {paymentTerms.map((record) => (
            <SavedRecord
              key={record.id}
              title={getMetadataString(record.metadata, "label", record.key)}
              detail={`Pay within ${getMetadataNumber(record.metadata, "dueDays", 0)} days, late fee ${getMetadataNumber(record.metadata, "lateFeePercent", 0)}%, ${reminderDays(record) ? `reminders after ${reminderDays(record)} days` : "no reminders"}`}
              isActive={record.isActive}
              selected={terms.id === record.id}
              onSelect={() => setTerms(termsForm(record))}
            />
          ))}
          {formTitle(terms.id, "payment term")}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <AdminTextField label="Name" required maxLength={64} value={terms.label} onChange={(event) => setTerms((current) => ({ ...current, label: event.target.value }))} />
            <AdminTextField label="Days to pay" required type="number" min={0} placeholder="e.g. 7" helperText="Days after the invoice date" value={terms.dueDays} onChange={(event) => setTerms((current) => ({ ...current, dueDays: event.target.value }))} />
            <AdminTextField label="Late fee (%)" type="number" min={0} placeholder="e.g. 2" value={terms.lateFeePercent} onChange={(event) => setTerms((current) => ({ ...current, lateFeePercent: event.target.value }))} />
            <AdminTextField label="Remind after (days)" placeholder="e.g. 1, 3" helperText="Days after the due date, separated by commas" value={terms.reminderDays} onChange={(event) => setTerms((current) => ({ ...current, reminderDays: event.target.value }))} />
          </div>
          <ActiveCheck label="Active" checked={terms.isActive} onChange={(isActive) => setTerms((current) => ({ ...current, isActive }))} />
          {formButtons("Save Payment Terms", handleSaveTerms, () => setTerms(emptyTerms))}
        </AdminCard>
      )}

      {tab === "warranty" && (
        <AdminCard className="max-w-3xl p-4 sm:p-6 space-y-4">
          {warrantyPeriods.length === 0 && <p className="text-sm text-brand-muted">No warranty saved yet.</p>}
          {warrantyPeriods.map((record) => (
            <SavedRecord
              key={record.id}
              title={serviceName(getMetadataString(record.metadata, "serviceTypeCode"))}
              detail={`${getMetadataNumber(record.metadata, "durationMonths", 0)} months`}
              isActive={record.isActive}
              selected={warranty.id === record.id}
              onSelect={() => setWarranty(warrantyForm(record))}
            />
          ))}
          {formTitle(warranty.id, "warranty")}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs font-semibold text-brand-muted">
              Service<span aria-hidden="true" className="text-status-emergency"> *</span>
              <select required value={warranty.serviceTypeCode} onChange={(event) => setWarranty((current) => ({ ...current, serviceTypeCode: event.target.value }))} className={selectClass}>
                <option value="">Select a service</option>
                {services.map((service) => <option key={service.code} value={service.code}>{service.label}</option>)}
              </select>
            </label>
            <AdminTextField label="Warranty (months)" required type="number" min={0} value={warranty.durationMonths} onChange={(event) => setWarranty((current) => ({ ...current, durationMonths: event.target.value }))} />
          </div>
          <ActiveCheck label="Active" checked={warranty.isActive} onChange={(isActive) => setWarranty((current) => ({ ...current, isActive }))} />
          {formButtons("Save Warranty", handleSaveWarranty, () => setWarranty(emptyWarranty))}
        </AdminCard>
      )}

      <ConfirmationDialog
        isOpen={unpricedToConfirm > 0}
        onClose={() => setUnpricedToConfirm(0)}
        onConfirm={() => void savePrices()}
        title="Save without a price?"
        description={`${unpricedToConfirm} ${unpricedToConfirm === 1 ? "box is" : "boxes are"} zero or empty and will be saved as not priced.`}
        confirmLabel="Save anyway"
      />
    </div>
  )
}
