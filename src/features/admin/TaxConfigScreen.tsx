/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useRBAC } from "@/core/auth/RBACProvider"
import * as React from "react"
import { SectionHeader, InlineLoader } from "@/components/shared/Layout"
import { AdminCard } from "@/components/shared/Cards"
import { AdminButton } from "@/components/shared/AdminButton"
import { AdminTextField } from "@/components/shared/AdminTextField"
import { StatusBadge } from "@/components/shared/Badges"
import { useMasterData } from "@/core/master-data/MasterDataProvider"
import { asOptionalNumber, formatCurrency, getMetadataBoolean, getMetadataNumber, getMetadataString, toSlugCode } from "./configuration-utils"
import { FileText, Receipt, Save } from "lucide-react"
import { toast } from "sonner"
import { SectionTabs } from "./SectionTabs"

interface TaxFormState {
  id?: string
  key: string
  category: string
  rate: string
  code: string
  codeLabel: string
  isInclusive: boolean
  isActive: boolean
}

interface InvoiceNumberingFormState {
  id?: string
  key: string
  prefix: string
  fiscalYearFormat: string
  nextNumber: string
  resetPolicy: string
  isActive: boolean
}

const createTaxForm = (): TaxFormState => ({
  key: "",
  category: "Labor",
  rate: "18",
  code: "9987",
  codeLabel: "SAC",
  isInclusive: false,
  isActive: true,
})

const createInvoiceForm = (): InvoiceNumberingFormState => ({
  key: "primary",
  prefix: "CZ",
  fiscalYearFormat: "YYYY",
  nextNumber: "10001",
  resetPolicy: "yearly",
  isActive: true,
})

// one shared empty list: a new [] on every render restarts the effects that depend on it
const NO_RECORDS: never[] = []

const TABS = [
  { id: "tax", label: "Tax rules" },
  { id: "numbers", label: "Invoice numbers" },
] as const

const selectClass = "h-10 w-full rounded-[8px] border border-input bg-brand-surface px-3 text-sm font-normal text-brand-navy"

// The same shape the server gives a new invoice today (InvoiceNumberGenerator): INV-date and time-4 digits.
const exampleInvoiceNumber = () => {
  const now = new Date()
  return `INV-${now.toISOString().replace(/\D/g, "").slice(0, 14)}-4821`
}

export default function TaxConfigScreen() {
  const { allows } = useRBAC()
  const canManage = allows("configuration.manage")
  const { configurations, loadConfiguration, saveConfiguration } = useMasterData()
  const [tab, setTab] = React.useState<(typeof TABS)[number]["id"]>("tax")
  const [taxForm, setTaxForm] = React.useState<TaxFormState>(createTaxForm())
  const [invoiceForm, setInvoiceForm] = React.useState<InvoiceNumberingFormState>(createInvoiceForm())
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)

  const taxRecords = configurations["tax"] ?? NO_RECORDS
  const invoiceRecords = configurations["invoice-numbering"] ?? NO_RECORDS

  const resetTaxForm = React.useCallback((record?: (typeof taxRecords)[number]) => {
    if (!record) {
      setTaxForm(createTaxForm())
      return
    }

    setTaxForm({
      id: record.id,
      key: record.key,
      category: getMetadataString(record.metadata, "category", record.key),
      rate: String(getMetadataNumber(record.metadata, "rate", 0)),
      code: getMetadataString(record.metadata, "code"),
      codeLabel: getMetadataString(record.metadata, "codeLabel", "HSN"),
      isInclusive: getMetadataBoolean(record.metadata, "isInclusive", false),
      isActive: record.isActive,
    })
  }, [])

  const resetInvoiceForm = React.useCallback((record?: (typeof invoiceRecords)[number]) => {
    if (!record) {
      setInvoiceForm(createInvoiceForm())
      return
    }

    setInvoiceForm({
      id: record.id,
      key: record.key,
      prefix: getMetadataString(record.metadata, "prefix", "CZ"),
      fiscalYearFormat: getMetadataString(record.metadata, "fiscalYearFormat", "YYYY"),
      nextNumber: String(getMetadataNumber(record.metadata, "nextNumber", 10001)),
      resetPolicy: getMetadataString(record.metadata, "resetPolicy", "yearly"),
      isActive: record.isActive,
    })
  }, [])

  React.useEffect(() => {
    const loadTaxConfiguration = async () => {
      try {
        const [loadedTaxRecords, loadedInvoiceRecords] = await Promise.all([
          loadConfiguration("tax"),
          loadConfiguration("invoice-numbering"),
        ])

        resetTaxForm(loadedTaxRecords[0])
        resetInvoiceForm(loadedInvoiceRecords[0])
      } catch (error) {
        console.error(error)
        toast.error("Unable to load tax configuration")
      } finally {
        setIsLoading(false)
      }
    }

    void loadTaxConfiguration()
  }, [loadConfiguration, resetInvoiceForm, resetTaxForm])

  const handleSaveTax = async () => {
    if (!taxForm.category.trim()) {
      toast.error("Enter what the tax is on")
      return
    }
    setIsSaving(true)
    try {
      await saveConfiguration("tax", {
        id: taxForm.id,
        key: taxForm.key.trim() || toSlugCode(taxForm.category),
        valueType: "json",
        isActive: taxForm.isActive,
        metadata: {
          category: taxForm.category.trim(),
          rate: asOptionalNumber(taxForm.rate),
          code: taxForm.code.trim(),
          codeLabel: taxForm.codeLabel.trim(),
          isInclusive: taxForm.isInclusive,
        },
      })
      toast.success("Tax rule saved")
      resetTaxForm()
    } catch (error) {
      console.error(error)
      toast.error("Failed to save tax rule")
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveInvoiceNumbering = async () => {
    setIsSaving(true)
    try {
      await saveConfiguration("invoice-numbering", {
        id: invoiceForm.id,
        key: invoiceForm.key.trim(),
        valueType: "json",
        isActive: invoiceForm.isActive,
        metadata: {
          prefix: invoiceForm.prefix.trim(),
          fiscalYearFormat: invoiceForm.fiscalYearFormat.trim(),
          nextNumber: asOptionalNumber(invoiceForm.nextNumber),
          resetPolicy: invoiceForm.resetPolicy.trim(),
        },
      })
      toast.success("Invoice numbering saved")
    } catch (error) {
      console.error(error)
      toast.error("Failed to save invoice numbering")
    } finally {
      setIsSaving(false)
    }
  }

  const previewBasePrice = 1500
  const previewTaxRate = asOptionalNumber(taxForm.rate)
  // Inclusive: the tax is already part of the price.
  const previewTaxValue = Math.round(
    taxForm.isInclusive ? previewBasePrice - (previewBasePrice * 100) / (100 + previewTaxRate) : (previewBasePrice * previewTaxRate) / 100
  )
  const previewTotal = taxForm.isInclusive ? previewBasePrice : previewBasePrice + previewTaxValue

  if (isLoading) {
    return <InlineLoader />
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Tax and Invoice Numbers</h1>
        <p className="text-sm text-brand-muted">The tax added to work, and how invoices are numbered.</p>
      </div>

      <SectionTabs tabs={[...TABS]} value={tab} onChange={setTab} />

      <div className="max-w-3xl">
        {tab === "tax" && (
          <AdminCard className="p-4 sm:p-6 space-y-5">
            <SectionHeader title="Tax rules" icon={<FileText size={18} />} />
            <div className="space-y-3">
              {taxRecords.length === 0 && <p className="text-sm text-brand-muted">No tax rule saved yet.</p>}
              {taxRecords.map((record) => (
                <button
                  key={record.id}
                  type="button"
                  onClick={() => resetTaxForm(record)}
                  className="w-full rounded-2xl border border-border p-4 text-left transition-all hover:border-brand-gold"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-brand-navy">{getMetadataString(record.metadata, "category", record.key)}</p>
                    <StatusBadge status={record.isActive ? "completed" : "cancelled"}>{record.isActive ? "active" : "inactive"}</StatusBadge>
                  </div>
                  <p className="mt-1 text-xs text-brand-navy">
                    {getMetadataNumber(record.metadata, "rate", 0)}%, {getMetadataString(record.metadata, "codeLabel", "Code")} {getMetadataString(record.metadata, "code", "not set")},{" "}
                    {getMetadataBoolean(record.metadata, "isInclusive", false) ? "included in the price" : "added to the price"}
                  </p>
                </button>
              ))}
            </div>

            <h3 className="border-t border-border pt-4 text-sm font-bold text-brand-navy">
              {taxForm.id ? "Edit rule" : "New rule (not saved yet - these are suggested values)"}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <AdminTextField label="Tax on" helperText="For example Labor or Parts" value={taxForm.category} onChange={(event) => setTaxForm((current) => ({ ...current, category: event.target.value }))} />
              <AdminTextField label="Tax rate (%)" type="number" value={taxForm.rate} onChange={(event) => setTaxForm((current) => ({ ...current, rate: event.target.value }))} />
              <label className="space-y-1.5 text-xs font-semibold text-brand-muted">
                Code type
                <select value={taxForm.codeLabel} onChange={(event) => setTaxForm((current) => ({ ...current, codeLabel: event.target.value }))} className={selectClass}>
                  {Array.from(new Set(["SAC", "HSN", taxForm.codeLabel])).filter(Boolean).map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <AdminTextField label={`${taxForm.codeLabel || "Tax"} code`} value={taxForm.code} onChange={(event) => setTaxForm((current) => ({ ...current, code: event.target.value }))} />
            </div>
            <div className="flex flex-wrap items-center gap-x-6">
              <label className="inline-flex min-h-11 items-center gap-2 text-sm text-brand-navy">
                <input type="checkbox" className="size-4" checked={taxForm.isInclusive} onChange={(event) => setTaxForm((current) => ({ ...current, isInclusive: event.target.checked }))} />
                Price already includes this tax
              </label>
              <label className="inline-flex min-h-11 items-center gap-2 text-sm text-brand-navy">
                <input type="checkbox" className="size-4" checked={taxForm.isActive} onChange={(event) => setTaxForm((current) => ({ ...current, isActive: event.target.checked }))} />
                Active
              </label>
            </div>

            <div className="space-y-1 rounded-xl bg-brand-navy/5 p-4 text-sm text-brand-navy">
              <p className="text-xs font-bold text-brand-muted">Example</p>
              <p>Price {formatCurrency(previewBasePrice)}, tax {formatCurrency(previewTaxValue)} ({previewTaxRate}%)</p>
              <p className="font-bold">Customer pays {formatCurrency(previewTotal)}</p>
            </div>

            <div className="flex flex-wrap gap-3">
              {canManage && (
                <AdminButton size="lg" onClick={handleSaveTax} isLoading={isSaving} iconLeft={<Save size={18} />}>
                  Save Tax Rule
                </AdminButton>
              )}
              <AdminButton size="lg" type="button" variant="secondary" onClick={() => resetTaxForm()}>
                New rule
              </AdminButton>
            </div>
          </AdminCard>
        )}

        {tab === "numbers" && (
          <AdminCard className="p-4 sm:p-6 space-y-5">
            <SectionHeader title="Invoice numbers" icon={<Receipt size={18} />} />
            <div className="rounded-2xl border border-dashed border-brand-navy/20 bg-brand-navy/5 p-4">
              <p className="text-xs font-bold text-brand-muted">An invoice made today is numbered like this</p>
              <p className="mt-1 break-all font-mono text-lg font-bold text-brand-navy">{exampleInvoiceNumber()}</p>
              <p className="mt-2 text-sm text-brand-navy">
                Numbers are made from the date and time. The settings below are kept, but invoices do not use them yet.
              </p>
            </div>
            <p className="text-sm font-bold text-brand-navy">{invoiceRecords.length ? "Saved settings" : "Not saved yet - these are suggested values"}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <AdminTextField label="Prefix" value={invoiceForm.prefix} onChange={(event) => setInvoiceForm((current) => ({ ...current, prefix: event.target.value }))} />
              <AdminTextField label="Next number" type="number" value={invoiceForm.nextNumber} onChange={(event) => setInvoiceForm((current) => ({ ...current, nextNumber: event.target.value }))} />
              <label className="space-y-1.5 text-xs font-semibold text-brand-muted">
                Year style
                <select value={invoiceForm.fiscalYearFormat} onChange={(event) => setInvoiceForm((current) => ({ ...current, fiscalYearFormat: event.target.value }))} className={selectClass}>
                  {Array.from(new Set(["YYYY", "YY", invoiceForm.fiscalYearFormat])).filter(Boolean).map((value) => (
                    <option key={value} value={value}>{value === "YYYY" ? "Four digits (2027)" : value === "YY" ? "Two digits (27)" : value}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-brand-muted">
                Start again
                <select value={invoiceForm.resetPolicy.toLowerCase()} onChange={(event) => setInvoiceForm((current) => ({ ...current, resetPolicy: event.target.value }))} className={selectClass}>
                  {Array.from(new Set(["yearly", "never", invoiceForm.resetPolicy.toLowerCase()])).filter(Boolean).map((value) => (
                    <option key={value} value={value}>{value === "yearly" ? "Every year" : value === "never" ? "Never" : value}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="inline-flex min-h-11 items-center gap-2 text-sm text-brand-navy">
              <input type="checkbox" className="size-4" checked={invoiceForm.isActive} onChange={(event) => setInvoiceForm((current) => ({ ...current, isActive: event.target.checked }))} />
              Active
            </label>
            {canManage && (
              <div>
                <AdminButton size="lg" onClick={handleSaveInvoiceNumbering} isLoading={isSaving} iconLeft={<Save size={18} />}>
                  Save Numbering
                </AdminButton>
              </div>
            )}
          </AdminCard>
        )}
      </div>
    </div>
  )
}
