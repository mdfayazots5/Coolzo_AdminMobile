/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { toast } from "sonner"
import { AdminButton } from "@/components/shared/AdminButton"
import { apiClient } from "@/core/network/api-client"
import { getApiErrorMessage } from "@/core/network/api-error"
import { Customer } from "@/core/network/customer-repository"
import { CustomerPicker } from "@/features/billing/CustomerPicker"
import { Req } from "@/features/billing/shared"

const empty = { name: "", type: "", brand: "", capacity: "", location: "", serialNumber: "", purchaseDate: "", lastServiceDate: "" }

const FIELDS: { key: keyof typeof empty; label: string; required?: boolean; type?: string }[] = [
  { key: "name", label: "Model or unit name", required: true },
  { key: "brand", label: "Brand", required: true },
  { key: "type", label: "AC type", required: true },
  { key: "capacity", label: "Capacity", required: true },
  { key: "location", label: "Location in the home" },
  { key: "serialNumber", label: "Serial number" },
  { key: "purchaseDate", label: "Purchase date", type: "date" },
  { key: "lastServiceDate", label: "Last service date", type: "date" },
]

/** Register a customer's AC unit, or edit one when `unit` is given. */
export function EquipmentFormDialog({
  unit,
  onClose,
  onSaved,
}: {
  unit?: { id: string; customerId: string }
  onClose: () => void
  onSaved: (equipmentId: string) => void
}) {
  const [customer, setCustomer] = React.useState<Customer | null>(null)
  const [form, setForm] = React.useState(empty)
  const [isLoading, setIsLoading] = React.useState(Boolean(unit))
  const [isSaving, setIsSaving] = React.useState(false)
  const customerId = unit?.customerId ?? customer?.id

  React.useEffect(() => {
    if (!unit) return
    apiClient
      .get<(Record<keyof typeof empty, string | null> & { customerEquipmentId: number })[]>(`/api/customers/${unit.customerId}/equipment`)
      .then((response) => {
        const found = response.data.find((item) => String(item.customerEquipmentId) === unit.id)
        if (!found) throw new Error("This unit could not be found.")
        setForm(Object.fromEntries(Object.keys(empty).map((key) => [key, found[key as keyof typeof empty] ?? ""])) as typeof empty)
        setIsLoading(false)
      })
      .catch((error) => {
        toast.error(getApiErrorMessage(error, "Could not load this unit."))
        onClose()
      })
  }, [])

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!customerId) {
      toast.error("Choose a customer first")
      return
    }

    const body = { ...form, purchaseDate: form.purchaseDate || null, lastServiceDate: form.lastServiceDate || null }
    setIsSaving(true)
    try {
      const response = unit
        ? await apiClient.put<{ customerEquipmentId: number }>(`/api/customers/${customerId}/equipment/${unit.id}`, { ...body, customerEquipmentId: Number(unit.id) })
        : await apiClient.post<{ customerEquipmentId: number }>(`/api/customers/${customerId}/equipment`, body)
      toast.success(unit ? "Unit updated" : "Unit registered")
      onSaved(String(response.data.customerEquipmentId))
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not save the unit."))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-brand-navy/40 p-0 sm:items-center sm:p-4">
      <form role="dialog" aria-modal="true" aria-label={unit ? "Edit unit" : "Register equipment"} onSubmit={handleSave} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-3xl bg-white p-6 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-brand-navy">{unit ? "Edit unit details" : "Register equipment"}</h2>
        {!unit && <CustomerPicker selected={customer} onSelect={setCustomer} />}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {FIELDS.map((field) => (
            <label key={field.key} className="block space-y-1 text-[11px] font-semibold uppercase tracking-wider text-brand-muted">
              {field.label}
              {field.required && <Req />}
              <input
                type={field.type ?? "text"}
                required={field.required}
                value={form[field.key]}
                disabled={isLoading}
                onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
                className="block h-11 w-full rounded-[8px] border border-input bg-white px-3 text-sm font-normal normal-case tracking-normal text-brand-navy outline-none focus:ring-2 focus:ring-brand-gold"
              />
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <AdminButton type="button" variant="outline" onClick={onClose}>
            Cancel
          </AdminButton>
          <AdminButton type="submit" disabled={isSaving || isLoading}>
            {isSaving ? "Saving..." : "Save"}
          </AdminButton>
        </div>
      </form>
    </div>
  )
}
