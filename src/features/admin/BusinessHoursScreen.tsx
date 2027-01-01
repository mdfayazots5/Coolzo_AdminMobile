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
import { asOptionalNumber, getMetadataNumber, getMetadataString, toSlugCode } from "./configuration-utils"
import { CalendarClock, Clock3, Plus, Save } from "lucide-react"
import { toast } from "sonner"
import { formatDate } from "@/lib/utils"
import { SectionTabs } from "./SectionTabs"

interface SlotRuleFormState {
  id?: string
  key: string
  label: string
  slotDurationMinutes: string
  bufferMinutes: string
  maxConcurrentPerTech: string
  advanceBookingWindowDays: string
  isActive: boolean
}

const WEEK_DAYS = [
  { dayOfWeekNumber: 1, dayName: "Monday" },
  { dayOfWeekNumber: 2, dayName: "Tuesday" },
  { dayOfWeekNumber: 3, dayName: "Wednesday" },
  { dayOfWeekNumber: 4, dayName: "Thursday" },
  { dayOfWeekNumber: 5, dayName: "Friday" },
  { dayOfWeekNumber: 6, dayName: "Saturday" },
  { dayOfWeekNumber: 0, dayName: "Sunday" },
]

const createDefaultHours = () =>
  WEEK_DAYS.map((day) => ({
    id: `${day.dayOfWeekNumber}`,
    dayOfWeekNumber: day.dayOfWeekNumber,
    dayName: day.dayName,
    startTimeLocal: day.dayOfWeekNumber === 0 ? null : "09:00",
    endTimeLocal: day.dayOfWeekNumber === 0 ? null : "18:00",
    isClosed: day.dayOfWeekNumber === 0,
  }))

const mergeBusinessHours = (
  records: {
    id: string
    dayOfWeekNumber: number
    dayName: string
    startTimeLocal?: string | null
    endTimeLocal?: string | null
    isClosed: boolean
  }[]
) =>
  WEEK_DAYS.map((day) => {
    const existing = records.find((record) => record.dayOfWeekNumber === day.dayOfWeekNumber)
    return existing || {
      id: `${day.dayOfWeekNumber}`,
      dayOfWeekNumber: day.dayOfWeekNumber,
      dayName: day.dayName,
      startTimeLocal: day.dayOfWeekNumber === 0 ? null : "09:00",
      endTimeLocal: day.dayOfWeekNumber === 0 ? null : "18:00",
      isClosed: day.dayOfWeekNumber === 0,
    }
  })

const createEmptySlotForm = (): SlotRuleFormState => ({
  key: "",
  label: "Default Working Slots",
  slotDurationMinutes: "120",
  bufferMinutes: "15",
  maxConcurrentPerTech: "3",
  advanceBookingWindowDays: "14",
  isActive: true,
})

const TABS = [
  { id: "hours", label: "Business hours" },
  { id: "slots", label: "Booking slots" },
  { id: "holidays", label: "Holidays" },
] as const

const timeClass = "h-11 w-full min-w-0 rounded-[8px] border border-input bg-brand-surface px-2 text-sm text-brand-navy disabled:opacity-40"

// A holiday that repeats has no meaningful year: "26 Jan, every year".
const holidayDay = (date: string, recurring: boolean) =>
  recurring ? `${formatDate(date).replace(/ \d{4}$/, "")}, every year` : formatDate(date)

export default function BusinessHoursScreen() {
  const [tab, setTab] = React.useState<(typeof TABS)[number]["id"]>("hours")
  const {
    businessHours,
    holidays,
    configurations,
    loadBusinessHours,
    saveBusinessHours,
    loadHolidays,
    saveHoliday,
    removeHoliday,
    loadConfiguration,
    saveConfiguration,
  } = useMasterData()
  const [hoursForm, setHoursForm] = React.useState(createDefaultHours())
  const [slotForm, setSlotForm] = React.useState<SlotRuleFormState>(createEmptySlotForm())
  const [holidayDate, setHolidayDate] = React.useState("")
  const [holidayName, setHolidayName] = React.useState("")
  const [isRecurringAnnually, setIsRecurringAnnually] = React.useState(true)
  const [editingHolidayId, setEditingHolidayId] = React.useState<string>()
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)

  const slotRules = React.useMemo(
    () =>
      [...(configurations["slot-availability"] || [])].sort((left, right) =>
        left.key.localeCompare(right.key)
      ),
    [configurations]
  )

  const resetSlotForm = React.useCallback((record?: (typeof slotRules)[number]) => {
    if (!record) {
      setSlotForm(createEmptySlotForm())
      return
    }

    setSlotForm({
      id: record.id,
      key: record.key,
      label: getMetadataString(record.metadata, "label", record.key),
      slotDurationMinutes: String(getMetadataNumber(record.metadata, "slotDurationMinutes", 120)),
      bufferMinutes: String(getMetadataNumber(record.metadata, "bufferMinutes", 15)),
      maxConcurrentPerTech: String(getMetadataNumber(record.metadata, "maxConcurrentPerTech", 3)),
      advanceBookingWindowDays: String(getMetadataNumber(record.metadata, "advanceBookingWindowDays", 14)),
      isActive: record.isActive,
    })
  }, [])

  React.useEffect(() => {
    const loadConfigurationData = async () => {
      try {
        const [loadedHours, , loadedSlots] = await Promise.all([
          loadBusinessHours(),
          loadHolidays(),
          loadConfiguration("slot-availability"),
        ])

        setHoursForm(mergeBusinessHours(loadedHours))
        // The first saved rule is shown for editing; with none, the defaults are marked as not saved.
        resetSlotForm(loadedSlots[0])
      } catch (error) {
        console.error(error)
        toast.error("Unable to load working-hours configuration")
      } finally {
        setIsLoading(false)
      }
    }

    void loadConfigurationData()
  }, [loadBusinessHours, loadConfiguration, loadHolidays, resetSlotForm])

  React.useEffect(() => {
    if (!isLoading) {
      setHoursForm(mergeBusinessHours(businessHours))
    }
  }, [businessHours, isLoading])

  const handleHourChange = (
    dayOfWeekNumber: number,
    field: "startTimeLocal" | "endTimeLocal" | "isClosed",
    value: string | boolean
  ) => {
    setHoursForm((current) =>
      current.map((item) => {
        if (item.dayOfWeekNumber !== dayOfWeekNumber) {
          return item
        }

        if (field === "isClosed") {
          return {
            ...item,
            isClosed: Boolean(value),
            startTimeLocal: value ? null : item.startTimeLocal || "09:00",
            endTimeLocal: value ? null : item.endTimeLocal || "18:00",
          }
        }

        return {
          ...item,
          [field]: String(value),
        }
      })
    )
  }

  const handleSaveHours = async () => {
    setIsSaving(true)
    try {
      await saveBusinessHours(hoursForm)
      toast.success("Business hours updated")
    } catch (error) {
      console.error(error)
      toast.error("Failed to save business hours")
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveSlotRules = async () => {
    if (!slotForm.label.trim()) {
      toast.error("Rule name is required")
      return
    }

    setIsSaving(true)
    try {
      await saveConfiguration("slot-availability", {
        id: slotForm.id,
        key: slotForm.key.trim() || toSlugCode(slotForm.label),
        valueType: "json",
        isActive: slotForm.isActive,
        metadata: {
          label: slotForm.label.trim(),
          slotDurationMinutes: asOptionalNumber(slotForm.slotDurationMinutes),
          bufferMinutes: asOptionalNumber(slotForm.bufferMinutes),
          maxConcurrentPerTech: asOptionalNumber(slotForm.maxConcurrentPerTech),
          advanceBookingWindowDays: asOptionalNumber(slotForm.advanceBookingWindowDays),
        },
      })
      toast.success("Slot rule saved")
      resetSlotForm()
    } catch (error) {
      console.error(error)
      toast.error("Failed to save slot rule")
    } finally {
      setIsSaving(false)
    }
  }

  const resetHolidayForm = () => {
    setEditingHolidayId(undefined)
    setHolidayDate("")
    setHolidayName("")
    setIsRecurringAnnually(true)
  }

  const handleEditHoliday = (holiday: (typeof holidays)[number]) => {
    setEditingHolidayId(holiday.id)
    setHolidayDate(holiday.holidayDate)
    setHolidayName(holiday.holidayName)
    setIsRecurringAnnually(holiday.isRecurringAnnually)
  }

  const handleSaveHoliday = async () => {
    if (!holidayDate || !holidayName.trim()) {
      toast.error("Holiday date and name are required")
      return
    }

    setIsSaving(true)
    try {
      await saveHoliday(
        { holidayDate, holidayName: holidayName.trim(), isRecurringAnnually, isActive: true },
        editingHolidayId
      )
      resetHolidayForm()
      toast.success(editingHolidayId ? "Holiday updated" : "Holiday created")
    } catch (error) {
      console.error(error)
      toast.error("Failed to save holiday")
    } finally {
      setIsSaving(false)
    }
  }

  const handleRemoveHoliday = async (id: string, name: string) => {
    if (!window.confirm(`Remove the holiday "${name}"? Bookings will be allowed on that date.`)) return

    try {
      await removeHoliday(id)
      if (editingHolidayId === id) resetHolidayForm()
      toast.success("Holiday removed")
    } catch (error) {
      console.error(error)
      toast.error("Failed to remove holiday")
    }
  }

  if (isLoading) {
    return <InlineLoader />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Hours, Slots and Holidays</h1>
        <p className="text-sm text-brand-muted">When you work and when customers can book.</p>
      </div>

      <SectionTabs tabs={[...TABS]} value={tab} onChange={setTab} />

      <div className="max-w-3xl">
        {tab === "hours" && (
          <AdminCard className="p-4 sm:p-6 space-y-4">
            <SectionHeader title="Business Hours" icon={<Clock3 size={18} />} />
            <div className="divide-y divide-border">
              {hoursForm.map((day) => (
                <div key={day.dayOfWeekNumber} className="grid grid-cols-[2.5rem_1fr_1fr] sm:grid-cols-[2.5rem_1fr_1fr_auto] items-center gap-2 py-2">
                  <p className="text-sm font-bold text-brand-navy" title={day.dayName}>{day.dayName.slice(0, 3)}</p>
                  {(["startTimeLocal", "endTimeLocal"] as const).map((field) => (
                    <input
                      key={field}
                      type="time"
                      aria-label={`${day.dayName} ${field === "startTimeLocal" ? "opens" : "closes"}`}
                      value={day[field] || ""}
                      disabled={day.isClosed}
                      onChange={(event) => handleHourChange(day.dayOfWeekNumber, field, event.target.value)}
                      className={timeClass}
                    />
                  ))}
                  <label className="col-start-2 sm:col-start-auto inline-flex min-h-11 items-center gap-1.5 text-sm text-brand-navy">
                    <input type="checkbox" className="size-4" checked={day.isClosed} onChange={(event) => handleHourChange(day.dayOfWeekNumber, "isClosed", event.target.checked)} />
                    Closed
                  </label>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              <AdminButton
                type="button"
                variant="secondary"
                onClick={() =>
                  setHoursForm((current) =>
                    current.map((day) => ({ ...day, startTimeLocal: current[0].startTimeLocal, endTimeLocal: current[0].endTimeLocal, isClosed: current[0].isClosed }))
                  )
                }
              >
                Copy Monday to all days
              </AdminButton>
              <AdminButton onClick={handleSaveHours} isLoading={isSaving} iconLeft={<Save size={18} />}>
                Save Business Hours
              </AdminButton>
            </div>
          </AdminCard>
        )}

        {tab === "slots" && (
          <AdminCard className="p-6 space-y-5">
            <SectionHeader title="Booking slot rules" icon={<CalendarClock size={18} />} />
            <div className="space-y-3">
              {slotRules.length === 0 ? (
                <p className="text-sm text-brand-muted">No slot rule saved yet.</p>
              ) : (
                slotRules.map((rule) => (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => resetSlotForm(rule)}
                    className="w-full rounded-2xl border border-border p-4 text-left transition-all hover:border-brand-gold"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-bold text-brand-navy">{getMetadataString(rule.metadata, "label", rule.key)}</p>
                      <StatusBadge status={rule.isActive ? "completed" : "cancelled"}>{rule.isActive ? "active" : "inactive"}</StatusBadge>
                    </div>
                    <p className="mt-1 text-xs text-brand-navy">
                      {getMetadataNumber(rule.metadata, "slotDurationMinutes", 0)} min slots, {getMetadataNumber(rule.metadata, "bufferMinutes", 0)} min gap, {getMetadataNumber(rule.metadata, "maxConcurrentPerTech", 0)} jobs at once per technician, book up to {getMetadataNumber(rule.metadata, "advanceBookingWindowDays", 0)} days ahead
                    </p>
                  </button>
                ))
              )}
            </div>
            <h3 className="border-t border-border pt-4 text-sm font-bold text-brand-navy">
              {slotForm.id ? "Edit rule" : "New rule (not saved yet - these are suggested values)"}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <AdminTextField
                label="Rule name"
                value={slotForm.label}
                onChange={(event) => setSlotForm((current) => ({ ...current, label: event.target.value }))}
              />
              <AdminTextField
                label="Slot length (minutes)"
                type="number"
                value={slotForm.slotDurationMinutes}
                onChange={(event) => setSlotForm((current) => ({ ...current, slotDurationMinutes: event.target.value }))}
              />
              <AdminTextField
                label="Gap between jobs (minutes)"
                type="number"
                value={slotForm.bufferMinutes}
                onChange={(event) => setSlotForm((current) => ({ ...current, bufferMinutes: event.target.value }))}
              />
              <AdminTextField
                label="Jobs at once per technician"
                type="number"
                value={slotForm.maxConcurrentPerTech}
                onChange={(event) => setSlotForm((current) => ({ ...current, maxConcurrentPerTech: event.target.value }))}
              />
              <AdminTextField
                label="Book up to (days ahead)" helperText="How many days ahead a customer can book"
                type="number"
                value={slotForm.advanceBookingWindowDays}
                onChange={(event) => setSlotForm((current) => ({ ...current, advanceBookingWindowDays: event.target.value }))}
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-brand-navy">
              <input
                type="checkbox"
                checked={slotForm.isActive}
                onChange={(event) => setSlotForm((current) => ({ ...current, isActive: event.target.checked }))}
              />
              Active rule
            </label>
            <div className="flex flex-wrap gap-3">
              <AdminButton onClick={handleSaveSlotRules} isLoading={isSaving} iconLeft={<Save size={18} />}>
                {slotForm.id ? "Update Slot Rule" : "Create Slot Rule"}
              </AdminButton>
              <AdminButton type="button" variant="secondary" onClick={() => resetSlotForm()}>
                New rule
              </AdminButton>
            </div>
          </AdminCard>
        )}

        {tab === "holidays" && (
          <AdminCard className="p-6 space-y-5">
            <div className="flex items-center justify-between">
              <SectionHeader title="Holiday Calendar" icon={<CalendarClock size={18} />} className="mb-0 border-t-0 pt-0" />
              <AdminButton size="sm" variant="secondary" onClick={resetHolidayForm} iconLeft={<Plus size={14} />}>
                New Holiday
              </AdminButton>
            </div>
            <AdminTextField
              label="Date"
              type="date"
              value={holidayDate}
              onChange={(event) => setHolidayDate(event.target.value)}
            />
            <AdminTextField
              label="Name"
              value={holidayName}
              onChange={(event) => setHolidayName(event.target.value)}
            />
            <label className="flex min-h-11 items-center gap-2 text-sm text-brand-navy">
              <input
                type="checkbox"
                checked={isRecurringAnnually}
                onChange={(event) => setIsRecurringAnnually(event.target.checked)}
              />
              Repeats every year
            </label>
            <div className="flex flex-wrap gap-3">
              <AdminButton onClick={handleSaveHoliday} isLoading={isSaving}>
                {editingHolidayId ? "Update Holiday" : "Save Holiday"}
              </AdminButton>
              {editingHolidayId && (
                <AdminButton type="button" variant="secondary" onClick={resetHolidayForm}>
                  Cancel
                </AdminButton>
              )}
            </div>

            <div className="space-y-3 pt-2">
              {holidays.length === 0 ? (
                <p className="text-sm text-brand-muted">No holidays configured yet.</p>
              ) : (
                [...holidays]
                  .sort((left, right) => left.holidayDate.localeCompare(right.holidayDate))
                  .map((holiday) => (
                    <div key={holiday.id} className="rounded-2xl border border-border p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-brand-navy">{holiday.holidayName}</p>
                          <p className="text-xs text-brand-muted">{holidayDay(holiday.holidayDate, holiday.isRecurringAnnually)}</p>
                        </div>
                        <StatusBadge status={holiday.isActive ? "completed" : "cancelled"}>
                          {holiday.isRecurringAnnually ? "yearly" : "one time"}
                        </StatusBadge>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <AdminButton type="button" size="sm" variant="secondary" aria-label={`Edit ${holiday.holidayName}`} onClick={() => handleEditHoliday(holiday)}>
                          Edit
                        </AdminButton>
                        <AdminButton type="button" size="sm" variant="secondary" aria-label={`Remove ${holiday.holidayName}`} onClick={() => handleRemoveHoliday(holiday.id, holiday.holidayName)}>
                          Remove
                        </AdminButton>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </AdminCard>
        )}
      </div>
    </div>
  )
}
