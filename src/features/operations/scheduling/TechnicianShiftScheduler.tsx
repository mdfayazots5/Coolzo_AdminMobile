/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react";
import { ArrowLeft, CalendarClock, Clock3, Coffee, Save, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { AdminCard } from "@/components/shared/Cards";
import { InlineLoader, SectionHeader } from "@/components/shared/Layout";
import { AdminButton } from "@/components/shared/AdminButton";
import { schedulingRepository, type SchedulingShiftDay } from "@/core/network/scheduling-repository";
import { technicianRepository, type Technician } from "@/core/network/technician-repository";
import { cn } from "@/lib/utils";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DEFAULT_SHIFT_START = "09:00";
const DEFAULT_SHIFT_END = "18:00";
const DEFAULT_BREAK_START = "13:00";
const DEFAULT_BREAK_END = "14:00";

type EditableShiftField = "shiftStartTime" | "shiftEndTime" | "breakStartTime" | "breakEndTime";

export default function TechnicianShiftScheduler() {
  const navigate = useNavigate();
  const [technicians, setTechnicians] = React.useState<Technician[]>([]);
  const [shiftState, setShiftState] = React.useState<Record<string, SchedulingShiftDay[]>>({});
  const [selectedTechnicianId, setSelectedTechnicianId] = React.useState<string>();
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    const loadRoster = async () => {
      try {
        const [technicianRows, shiftRows] = await Promise.all([
          technicianRepository.getTechnicians({ activeOnly: true }),
          schedulingRepository.getTechnicianShifts(),
        ]);

        const shiftLookup = new Map(
          shiftRows.map((shift) => [shift.technicianId, normalizeShiftDays(shift.days)]),
        );

        setTechnicians(technicianRows);
        setShiftState(
          Object.fromEntries(
            technicianRows.map((technician) => [
              technician.id,
              shiftLookup.get(technician.id) || buildFallbackShiftDays(),
            ]),
          ),
        );
        setSelectedTechnicianId((current) => current || technicianRows[0]?.id);
      } catch (error) {
        console.error(error);
        toast.error("Failed to load technician shifts");
      } finally {
        setIsLoading(false);
      }
    };

    void loadRoster();
  }, []);

  const selectedTechnician = React.useMemo(
    () => technicians.find((technician) => technician.id === selectedTechnicianId),
    [selectedTechnicianId, technicians],
  );

  const selectedDays = React.useMemo(
    () => (selectedTechnicianId ? shiftState[selectedTechnicianId] || buildFallbackShiftDays() : []),
    [selectedTechnicianId, shiftState],
  );

  const handleDayChange = React.useCallback(
    (dayOfWeekNumber: number, updater: (day: SchedulingShiftDay) => SchedulingShiftDay) => {
      if (!selectedTechnicianId) {
        return;
      }

      setShiftState((current) => ({
        ...current,
        [selectedTechnicianId]: normalizeShiftDays(
          (current[selectedTechnicianId] || buildFallbackShiftDays()).map((day) =>
            day.dayOfWeekNumber === dayOfWeekNumber ? updater(day) : day,
          ),
        ),
      }));
    },
    [selectedTechnicianId],
  );

  const handleTimeChange = (dayOfWeekNumber: number, field: EditableShiftField, value: string) => {
    handleDayChange(dayOfWeekNumber, (day) => ({
      ...day,
      [field]: value || undefined,
    }));
  };

  const handleOffDutyToggle = (dayOfWeekNumber: number) => {
    handleDayChange(dayOfWeekNumber, (day) => {
      const nextOffDuty = !day.isOffDuty;
      return nextOffDuty
        ? {
            ...day,
            isOffDuty: true,
            shiftStartTime: undefined,
            shiftEndTime: undefined,
            breakStartTime: undefined,
            breakEndTime: undefined,
          }
        : {
            ...day,
            isOffDuty: false,
            shiftStartTime: day.shiftStartTime || DEFAULT_SHIFT_START,
            shiftEndTime: day.shiftEndTime || DEFAULT_SHIFT_END,
            breakStartTime: day.breakStartTime,
            breakEndTime: day.breakEndTime,
          };
    });
  };

  const handleBreakToggle = (dayOfWeekNumber: number) => {
    handleDayChange(dayOfWeekNumber, (day) => {
      const hasBreak = Boolean(day.breakStartTime || day.breakEndTime);
      return {
        ...day,
        breakStartTime: hasBreak ? undefined : day.breakStartTime || DEFAULT_BREAK_START,
        breakEndTime: hasBreak ? undefined : day.breakEndTime || DEFAULT_BREAK_END,
      };
    });
  };

  // copies one day's hours and break onto the other working days (saved only on Save)
  const handleCopyToOtherDays = (source: SchedulingShiftDay) => {
    if (!selectedTechnicianId) {
      return;
    }

    setShiftState((current) => ({
      ...current,
      [selectedTechnicianId]: (current[selectedTechnicianId] || buildFallbackShiftDays()).map((day) =>
        day.isOffDuty
          ? day
          : {
              ...day,
              shiftStartTime: source.shiftStartTime,
              shiftEndTime: source.shiftEndTime,
              breakStartTime: source.breakStartTime,
              breakEndTime: source.breakEndTime,
            },
      ),
    }));
    toast.info(`${source.dayName} hours copied to the other working days. Save to keep them.`);
  };

  const handleSave = async () => {
    if (!selectedTechnicianId) {
      return;
    }

    setIsSaving(true);
    try {
      const savedShift = await schedulingRepository.updateTechnicianShifts({
        technicianId: selectedTechnicianId,
        days: selectedDays.map((day) => ({
          ...day,
          shiftStartTime: day.isOffDuty ? undefined : day.shiftStartTime || undefined,
          shiftEndTime: day.isOffDuty ? undefined : day.shiftEndTime || undefined,
          breakStartTime: day.isOffDuty ? undefined : day.breakStartTime || undefined,
          breakEndTime: day.isOffDuty ? undefined : day.breakEndTime || undefined,
        })),
      });

      setShiftState((current) => ({
        ...current,
        [savedShift.technicianId]: normalizeShiftDays(savedShift.days),
      }));
      toast.success("Technician roster updated");
    } catch (error) {
      console.error(error);
      toast.error("Failed to update technician roster");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <InlineLoader className="h-screen" />;
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="rounded-full p-2 transition-colors hover:bg-brand-navy/5"
        >
          <ArrowLeft size={20} className="text-brand-navy" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Technician Shift Scheduler</h1>
          <p className="text-sm text-brand-muted">Weekly working hours, breaks and days off</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-4">
          <AdminCard className="overflow-hidden p-0">
            <div className="border-b border-border bg-brand-navy/[0.02] px-4 py-4">
              <SectionHeader title="Technicians" icon={<User size={18} />} className="mb-0" />
            </div>
            <div className="divide-y divide-border">
              {technicians.map((technician) => {
                const activeDays = (shiftState[technician.id] || []).filter((day) => !day.isOffDuty).length;
                return (
                  <button
                    key={technician.id}
                    onClick={() => setSelectedTechnicianId(technician.id)}
                    className={cn(
                      "w-full px-4 py-4 text-left transition-colors",
                      selectedTechnicianId === technician.id ? "bg-brand-navy/5" : "hover:bg-brand-navy/[0.02]",
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex size-11 items-center justify-center overflow-hidden rounded-2xl border border-brand-navy/10 bg-brand-navy/5 text-brand-navy">
                        {technician.photo ? (
                          <img
                            src={technician.photo}
                            alt={technician.name}
                            className="size-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <User size={18} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-brand-navy">{technician.name}</p>
                        <p className="mt-1 text-xs text-brand-muted">
                          {activeDays} working days
                          {technician.zoneAssignments.find((assignment) => assignment.isPrimary)?.name
                            ? ` • ${technician.zoneAssignments.find((assignment) => assignment.isPrimary)?.name}`
                            : ""}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </AdminCard>

          <AdminCard className="border-brand-gold/20 bg-brand-gold/10 p-6">
            <div className="flex gap-3">
              <ShieldCheck size={20} className="shrink-0 text-brand-gold" />
              <div>
                <h4 className="text-xs font-bold uppercase tracking-widest text-brand-navy">Roster Rules</h4>
                <p className="mt-1 text-[11px] leading-relaxed text-brand-navy/70">
                  Working days require valid shift hours. Break windows are optional, but if used they must stay inside the
                  shift window.
                </p>
              </div>
            </div>
          </AdminCard>
        </div>

        <div className="xl:col-span-8">
          {selectedTechnician ? (
            <div className="space-y-6">
              <AdminCard className="p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-brand-navy">{selectedTechnician.name}</h2>
                    <p className="text-sm text-brand-muted">
                      {selectedTechnician.zoneAssignments.find((assignment) => assignment.isPrimary)?.name}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedTechnician.skills.slice(0, 4).map((skill) => (
                      <span
                        key={skill.id}
                        className="rounded-full bg-brand-navy/5 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-brand-navy"
                      >
                        {skill.name}
                      </span>
                    ))}
                  </div>
                </div>
              </AdminCard>

              <AdminCard className="overflow-hidden p-0">
                <div className="border-b border-border bg-brand-navy/[0.02] px-6 py-4">
                  <SectionHeader title="Weekly Shift Plan" icon={<CalendarClock size={18} />} className="mb-0" />
                </div>
                <div className="divide-y divide-border">
                  {selectedDays.map((day) => {
                    const hasBreak = Boolean(day.breakStartTime || day.breakEndTime);
                    return (
                      <div
                        key={day.dayOfWeekNumber}
                        className={cn("flex flex-wrap items-center gap-3 px-4 py-3 md:px-6", day.isOffDuty && "bg-brand-navy/[0.02]")}
                      >
                        <p className="w-24 text-sm font-bold text-brand-navy">{day.dayName}</p>

                        {day.isOffDuty ? (
                          <p className="text-sm text-brand-muted">Off duty</p>
                        ) : (
                          <>
                            <TimeField
                              label={`${day.dayName} shift start`}
                              icon={<Clock3 size={14} className="text-brand-muted" />}
                              value={day.shiftStartTime || ""}
                              onChange={(value) => handleTimeChange(day.dayOfWeekNumber, "shiftStartTime", value)}
                            />
                            <span className="text-sm text-brand-muted">to</span>
                            <TimeField
                              label={`${day.dayName} shift end`}
                              icon={<Clock3 size={14} className="text-brand-muted" />}
                              value={day.shiftEndTime || ""}
                              onChange={(value) => handleTimeChange(day.dayOfWeekNumber, "shiftEndTime", value)}
                            />
                            {hasBreak && (
                              <div className="flex flex-wrap items-center gap-3">
                                <TimeField
                                  label={`${day.dayName} break start`}
                                  icon={<Coffee size={14} className="text-brand-muted" />}
                                  value={day.breakStartTime || ""}
                                  onChange={(value) => handleTimeChange(day.dayOfWeekNumber, "breakStartTime", value)}
                                />
                                <span className="text-sm text-brand-muted">to</span>
                                <TimeField
                                  label={`${day.dayName} break end`}
                                  icon={<Coffee size={14} className="text-brand-muted" />}
                                  value={day.breakEndTime || ""}
                                  onChange={(value) => handleTimeChange(day.dayOfWeekNumber, "breakEndTime", value)}
                                />
                              </div>
                            )}
                          </>
                        )}

                        <div className="ml-auto flex flex-wrap gap-2">
                          {!day.isOffDuty && (
                            <>
                              <button onClick={() => handleBreakToggle(day.dayOfWeekNumber)} className={rowButtonClass}>
                                {hasBreak ? "Remove break" : "Add break"}
                              </button>
                              <button onClick={() => handleCopyToOtherDays(day)} className={rowButtonClass}>
                                Copy to other days
                              </button>
                            </>
                          )}
                          <button onClick={() => handleOffDutyToggle(day.dayOfWeekNumber)} className={rowButtonClass}>
                            {day.isOffDuty ? "Set working day" : "Set off duty"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </AdminCard>

              <div className="sticky bottom-20 z-10 flex justify-end rounded-xl border border-border bg-white p-3 shadow-lg md:bottom-4">
                <AdminButton onClick={handleSave} disabled={isSaving} iconLeft={<Save size={18} />}>
                  {isSaving ? "Saving..." : "Save Shift Schedule"}
                </AdminButton>
              </div>
            </div>
          ) : (
            <AdminCard className="p-10 text-center text-sm text-brand-muted">
              No active technicians are available for shift scheduling.
            </AdminCard>
          )}
        </div>
      </div>
    </div>
  );
}

function TimeField(props: {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center gap-2 rounded-xl border border-border bg-brand-navy/[0.03] px-3 py-2">
      {props.icon}
      <input
        type="time"
        aria-label={props.label}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        className="border-none bg-transparent text-sm font-bold text-brand-navy outline-none"
      />
    </label>
  );
}

const rowButtonClass =
  "rounded-lg bg-brand-navy/5 px-3 py-2 text-xs font-bold text-brand-navy transition-colors hover:bg-brand-navy/10";

function buildFallbackShiftDays(): SchedulingShiftDay[] {
  return DAY_NAMES.map((dayName, dayOfWeekNumber) => ({
    dayOfWeekNumber,
    dayName,
    isOffDuty: dayOfWeekNumber === 0,
    shiftStartTime: dayOfWeekNumber === 0 ? undefined : DEFAULT_SHIFT_START,
    shiftEndTime: dayOfWeekNumber === 0 ? undefined : DEFAULT_SHIFT_END,
    breakStartTime: undefined,
    breakEndTime: undefined,
  }));
}

function normalizeShiftDays(days: SchedulingShiftDay[]): SchedulingShiftDay[] {
  const fallback = buildFallbackShiftDays();
  const lookup = new Map(days.map((day) => [day.dayOfWeekNumber, day]));

  return fallback.map((day) => {
    const existing = lookup.get(day.dayOfWeekNumber);
    return existing
      ? {
          ...existing,
          dayName: existing.dayName || day.dayName,
        }
      : day;
  });
}
