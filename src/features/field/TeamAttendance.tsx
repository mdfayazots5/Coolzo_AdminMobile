/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { AdminCard } from "@/components/shared/Cards";
import { AdminButton } from "@/components/shared/AdminButton";
import { InlineLoader } from "@/components/shared/Layout";
import { getApiErrorMessage } from "@/core/network/api-error";
import { AttendanceRecord, Technician, technicianRepository } from "@/core/network/technician-repository";
import { plainLabel } from "@/features/team/labels";
import { cn } from "@/lib/utils";

type Row = { technician: Technician; record?: AttendanceRecord; failed: boolean };

const time = (value?: string) =>
  value ? new Date(value).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "";

const describe = ({ record, failed }: Row) => {
  if (failed) return { text: "Could not load", tone: "text-status-emergency" };
  if (record?.checkOut) return { text: `${time(record.checkIn)} to ${time(record.checkOut)}`, tone: "text-brand-navy" };
  if (record?.checkIn) return { text: `Checked in ${time(record.checkIn)}`, tone: "text-status-completed" };
  if (record && record.status !== "present") return { text: plainLabel(record.workflowStatus), tone: "text-brand-navy" };
  return { text: "Not checked in", tone: "text-brand-muted" };
};

// Today's attendance of every technician, for office roles.
export function TeamAttendance() {
  const navigate = useNavigate();
  const [rows, setRows] = React.useState<Row[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState("");

  const load = React.useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const today = new Date().toLocaleDateString("en-CA");
      const [year, month] = today.split("-").map(Number);
      const technicians = await technicianRepository.getTechnicians({});
      setRows(
        await Promise.all(
          technicians.map(async (technician) => {
            try {
              const records = await technicianRepository.getTechnicianAttendance(technician.id, year, month);
              return { technician, record: records.find((item) => item.date.slice(0, 10) === today), failed: false };
            } catch {
              return { technician, failed: true };
            }
          }),
        ),
      );
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to load team attendance"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const checkedIn = rows.filter((row) => row.record?.checkIn && !row.record.checkOut).length;

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-navy">Team attendance</h1>
          <p className="text-sm text-brand-muted">
            {isLoading || errorMessage ? "Today" : `Today: ${checkedIn} of ${rows.length} technicians checked in`}
          </p>
        </div>
        <AdminButton variant="outline" size="sm" onClick={() => void load()}>
          Refresh
        </AdminButton>
      </div>

      {isLoading ? (
        <InlineLoader />
      ) : errorMessage ? (
        <AdminCard className="p-8 text-center text-sm text-brand-muted">{errorMessage}</AdminCard>
      ) : rows.length === 0 ? (
        <AdminCard className="p-8 text-center text-sm text-brand-muted">No technicians yet.</AdminCard>
      ) : (
        <AdminCard className="divide-y divide-border">
          {rows.map((row) => {
            const state = describe(row);
            return (
              <button
                key={row.technician.id}
                type="button"
                onClick={() => navigate(`/team/${row.technician.id}`)}
                className="flex w-full items-center gap-3 p-3 text-left"
              >
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-brand-navy">{row.technician.name}</span>
                <span className={cn("shrink-0 text-xs font-bold", state.tone)}>{state.text}</span>
                <ChevronRight size={16} className="shrink-0 text-brand-muted" />
              </button>
            );
          })}
        </AdminCard>
      )}
    </div>
  );
}
