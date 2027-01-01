/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react";
import { useNavigate } from "react-router-dom";
import {
  Clock3,
  ClipboardList,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  UserCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/core/network/api-error"
import { AdminCard } from "@/components/shared/Cards";
import { AdminButton } from "@/components/shared/AdminButton";
import { StatusBadge } from "@/components/shared/Badges";
import { InlineLoader } from "@/components/shared/Layout";
import {
  FieldAttendanceRecord,
  FieldJobListItem,
  HelperJobView,
  fieldWorkflowRepository,
} from "@/core/network/field-workflow-repository";
import { UserRole, useAuthStore } from "@/store/auth-store";
import { useRBAC } from "@/core/auth/RBACProvider";
import { FieldStaffOnly, isFieldStaff } from "./fieldStaff";

const isTodayRecord = (attendance?: FieldAttendanceRecord | null) =>
  attendance?.attendanceDate === new Date().toISOString().slice(0, 10);

const captureLocation = async () =>
  new Promise<{ latitude?: number; longitude?: number }>((resolve) => {
    if (!navigator.geolocation) {
      resolve({});
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      () => resolve({}),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  });

export default function TechnicianHomeDashboard() {
  const { user } = useAuthStore();
  return isFieldStaff(user?.role) ? <FieldDashboard /> : <FieldStaffOnly />;
}

function FieldDashboard() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { canView } = useRBAC();
  const isHelper = user?.role === UserRole.HELPER;
  const [isLoading, setIsLoading] = React.useState(true);
  const [jobs, setJobs] = React.useState<FieldJobListItem[]>([]);
  const [attendance, setAttendance] = React.useState<FieldAttendanceRecord | null>(null);
  const [helperJob, setHelperJob] = React.useState<HelperJobView | null>(null);
  const [isSubmittingAttendance, setIsSubmittingAttendance] = React.useState(false);

  const loadDashboard = React.useCallback(async () => {
    setIsLoading(true);
    try {
      if (isHelper) {
        const assignment = await fieldWorkflowRepository.getHelperJobView();
        setHelperJob(assignment);
        setAttendance(
          assignment?.attendance.find((item) => isTodayRecord(item)) ?? assignment?.attendance[0] ?? null,
        );
      } else {
        const myJobs = await fieldWorkflowRepository.getMyJobs();
        setJobs(myJobs);
        const cachedAttendance = fieldWorkflowRepository.getCachedAttendance();
        setAttendance(isTodayRecord(cachedAttendance) ? cachedAttendance : null);
      }
    } catch (error) {
      console.error(error);
      toast.error("Unable to load field dashboard.");
    } finally {
      setIsLoading(false);
    }
  }, [isHelper]);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleTechnicianAttendance = async (mode: "check-in" | "check-out") => {
    setIsSubmittingAttendance(true);
    try {
      const location = await captureLocation();
      const nextAttendance =
        mode === "check-in"
          ? await fieldWorkflowRepository.checkIn("Base / field start", location.latitude, location.longitude)
          : await fieldWorkflowRepository.checkOut("Field wrap-up", location.latitude, location.longitude);
      setAttendance(nextAttendance);
      toast.success(mode === "check-in" ? "Checked in successfully." : "Checked out successfully.");
    } catch (error) {
      console.error(error);
      toast.error(getApiErrorMessage(error, `Unable to ${mode} right now.`));
    } finally {
      setIsSubmittingAttendance(false);
    }
  };

  const handleHelperAttendance = async (mode: "check-in" | "check-out") => {
    setIsSubmittingAttendance(true);
    try {
      const nextAttendance =
        mode === "check-in"
          ? await fieldWorkflowRepository.checkInHelper("Helper shift started")
          : await fieldWorkflowRepository.checkOutHelper("Helper shift closed");
      setAttendance(nextAttendance);
      setHelperJob((current) =>
        current
          ? {
              ...current,
              attendance:
                mode === "check-in"
                  ? [nextAttendance, ...current.attendance]
                  : [nextAttendance, ...current.attendance.slice(1)],
            }
          : current,
      );
      toast.success(mode === "check-in" ? "Helper attendance recorded." : "Helper check-out recorded.");
    } catch (error) {
      console.error(error);
      toast.error(`Unable to ${mode} right now.`);
    } finally {
      setIsSubmittingAttendance(false);
    }
  };

  if (isLoading) {
    return <InlineLoader className="h-screen" />;
  }

  if (isHelper) {
    return (
      <HelperDashboard
        attendance={attendance}
        helperJob={helperJob}
        isSubmittingAttendance={isSubmittingAttendance}
        onRefresh={loadDashboard}
        onAttendance={handleHelperAttendance}
        onOpenJob={(serviceRequestId) => navigate(`/field/helper/job/${serviceRequestId}`)}
        canRecordAttendance={Boolean(helperJob?.serviceRequestId)}
      />
    );
  }

  const openJobs = jobs.filter((job) => job.status !== "completed" && job.status !== "cancelled");
  const completedCount = jobs.filter((job) => job.status === "completed").length;
  const nextJob = openJobs[0];
  const isCheckedIn = Boolean(attendance?.checkInOnUtc && !attendance?.checkOutOnUtc);

  return (
    <div className="space-y-6 pb-24">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-brand-navy text-brand-gold">
            <UserCircle2 size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-brand-navy">{user?.name || "Field Team"}</h1>
            <p className="text-sm text-brand-muted">Technician</p>
          </div>
        </div>
        {canView("attendance") && (
          <AdminButton variant="secondary" onClick={() => navigate("/attendance")}>
            Attendance
          </AdminButton>
        )}
      </div>

      <AdminCard className="overflow-hidden border-none bg-brand-navy p-6 text-white">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <h2 className="text-xl font-bold">
              {isCheckedIn ? "You are checked in." : "Check in before your first job."}
            </h2>
            <p className="max-w-xl text-sm text-white/80">
              Open each job to record your arrival, photos, report and payment.
            </p>
          </div>
          <AdminButton
            isLoading={isSubmittingAttendance}
            onClick={() => handleTechnicianAttendance(isCheckedIn ? "check-out" : "check-in")}
          >
            {isCheckedIn ? "Check Out" : "Check In"}
          </AdminButton>
        </div>
      </AdminCard>

      <div className="grid grid-cols-3 gap-2 md:gap-4">
        <KpiCard label="Assigned jobs" value={jobs.length} icon={<ClipboardList size={18} />} />
        <KpiCard label="Open jobs" value={openJobs.length} icon={<Navigation size={18} />} />
        <KpiCard label="Completed" value={completedCount} icon={<ShieldCheck size={18} />} />
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-brand-navy">Open jobs</h3>
          <p className="text-sm text-brand-muted">In order of their scheduled time.</p>
        </div>
        <AdminButton variant="secondary" onClick={() => navigate("/field/jobs")}>
          View All
        </AdminButton>
      </div>

      {nextJob ? (
        <AdminCard className="rounded-[32px] border-brand-gold/25 bg-brand-gold/10 p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-brand-muted">Next job</p>
              <div>
                <h3 className="break-words text-lg font-bold text-brand-navy md:text-2xl">{nextJob.serviceRequestNumber}</h3>
                <p className="text-sm text-brand-navy/70">{nextJob.serviceName}</p>
              </div>
              <div className="space-y-2 text-sm text-brand-navy/80">
                <div className="flex items-center gap-2">
                  <Clock3 size={14} className="text-brand-gold" />
                  <span>{nextJob.slotLabel}</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin size={14} className="mt-0.5 text-brand-gold" />
                  <span>{nextJob.addressSummary}</span>
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <AdminButton onClick={() => navigate(`/field/job/${nextJob.id}`)}>Open job</AdminButton>
              <AdminButton
                variant="secondary"
                onClick={() => window.open(`tel:${nextJob.mobileNumber}`, "_self")}
              >
                <Phone size={14} /> Call Customer
              </AdminButton>
            </div>
          </div>
        </AdminCard>
      ) : (
        <AdminCard className="rounded-[32px] border-dashed p-8 text-center">
          <ClipboardList size={28} className="mx-auto mb-3 text-brand-muted" />
          <h3 className="text-base font-bold text-brand-navy">No open jobs.</h3>
          <p className="mt-2 text-sm text-brand-muted">New jobs appear here once they are assigned to you.</p>
        </AdminCard>
      )}

        <div className="space-y-3">
          {openJobs.slice(1).map((job) => (
            <button
              key={job.id}
              className="w-full rounded-[28px] border border-border bg-white p-5 text-left transition hover:border-brand-gold/40"
              onClick={() => navigate(`/field/job/${job.id}`)}
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <h4 className="text-base font-bold text-brand-navy">{job.customerName}</h4>
                    <StatusBadge status={job.status}>{job.currentStatus}</StatusBadge>
                  </div>
                  <p className="mt-1 text-sm text-brand-muted">
                    {job.serviceRequestNumber} • {job.serviceName}
                  </p>
                </div>
                <div className="space-y-1 text-sm text-brand-navy/75 md:text-right">
                  <p className="font-medium">{job.slotLabel}</p>
                  <p>{job.addressSummary}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
    </div>
  );
}

function HelperDashboard(props: {
  helperJob: HelperJobView | null;
  attendance: FieldAttendanceRecord | null;
  isSubmittingAttendance: boolean;
  onRefresh: () => Promise<void>;
  onAttendance: (mode: "check-in" | "check-out") => Promise<void>;
  onOpenJob: (serviceRequestId: string) => void;
  canRecordAttendance: boolean;
}) {
  const { helperJob, attendance, isSubmittingAttendance, onRefresh, onAttendance, onOpenJob, canRecordAttendance } = props;
  const isCheckedIn = Boolean(attendance?.checkInOnUtc && !attendance?.checkOutOnUtc);
  const completedTasks = helperJob?.tasks.filter((task) => task.responseStatus.toLowerCase() !== "pending").length ?? 0;

  return (
    <div className="space-y-6 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-brand-navy">My work</h1>
          <p className="text-sm text-brand-muted">Your attendance, job and tasks.</p>
        </div>
        <AdminButton variant="secondary" onClick={() => void onRefresh()}>
          Refresh
        </AdminButton>
      </div>

      <AdminCard className="rounded-[32px] border-brand-gold/25 bg-brand-navy p-6 text-white">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-white/75">Attendance</p>
            <h2 className="mt-2 text-2xl font-bold">
              {isCheckedIn ? "Checked in with the field team." : "Check in before helper tasks begin."}
            </h2>
            <p className="mt-2 text-sm text-white/65">
              Check in, then work through your tasks and add photos.
            </p>
          </div>
          <AdminButton
            isLoading={isSubmittingAttendance}
            disabled={!canRecordAttendance}
            onClick={() => void onAttendance(isCheckedIn ? "check-out" : "check-in")}
          >
            {canRecordAttendance ? (isCheckedIn ? "Check Out" : "Check In") : "Await Assignment"}
          </AdminButton>
        </div>
      </AdminCard>

      <div className="grid gap-4 md:grid-cols-3">
        <KpiCard label="Task Responses" value={completedTasks} icon={<ClipboardList size={18} />} />
        <KpiCard
          label="Open Tasks"
          value={(helperJob?.tasks.length ?? 0) - completedTasks}
          icon={<Navigation size={18} />}
        />
        <KpiCard label="Attendance Logs" value={helperJob?.attendance.length ?? 0} icon={<ShieldCheck size={18} />} />
      </div>

      {helperJob?.serviceRequestId ? (
        <AdminCard className="rounded-[32px] border p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-brand-muted">Current assignment</p>
              <div>
                <h3 className="text-2xl font-bold text-brand-navy">{helperJob.serviceRequestNumber}</h3>
                <p className="text-sm text-brand-navy/70">{helperJob.serviceName}</p>
              </div>
              <div className="space-y-2 text-sm text-brand-navy/80">
                <div className="flex items-center gap-2">
                  <UserCircle2 size={14} className="text-brand-gold" />
                  <span>Lead technician: {helperJob.technicianName || "Assigned technician"}</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin size={14} className="mt-0.5 text-brand-gold" />
                  <span>{helperJob.addressSummary}</span>
                </div>
              </div>
            </div>
            <AdminButton onClick={() => onOpenJob(helperJob.serviceRequestId!)}>Open Helper View</AdminButton>
          </div>
        </AdminCard>
      ) : (
        <AdminCard className="rounded-[32px] border-dashed p-8 text-center">
          <ClipboardList size={28} className="mx-auto mb-3 text-brand-muted" />
          <h3 className="text-base font-bold text-brand-navy">No active helper assignment.</h3>
          <p className="mt-2 text-sm text-brand-muted">Your job appears here once you are assigned to a technician.</p>
        </AdminCard>
      )}
    </div>
  );
}

function KpiCard(props: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <AdminCard className="border p-3 md:p-5">
      <div className="mb-4 hidden size-11 items-center justify-center rounded-2xl bg-brand-navy text-brand-gold md:flex">
        {props.icon}
      </div>
      <p className="text-2xl font-bold text-brand-navy">{props.value}</p>
      <p className="text-xs text-brand-muted">{props.label}</p>
    </AdminCard>
  );
}

