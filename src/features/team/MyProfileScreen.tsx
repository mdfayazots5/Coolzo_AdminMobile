/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { AdminCard } from "@/components/shared/Cards"
import { StatusBadge } from "@/components/shared/Badges"
import { useAuthStore, UserRole } from "@/store/auth-store"
import { authRepository } from "@/core/network/auth-repository"
import { 
  User, 
  Briefcase, 
  Star, 
  ShieldCheck, 
  Phone, 
  MapPin, 
  LogOut,
  AlertCircle
} from "lucide-react"
import { technicianRepository, Technician } from "@/core/network/technician-repository"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn } from "@/lib/utils"
import { InlineLoader } from "@/components/shared/Layout"
import { toast } from "sonner"

const noPassword = { current: "", next: "", repeat: "" }

function ChangePassword({ onChanged }: { onChanged: () => void }) {
  const [form, setForm] = React.useState(noPassword)
  const [error, setError] = React.useState("")
  const [isSaving, setIsSaving] = React.useState(false)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (form.next.length < 8 || !/[A-Za-z]/.test(form.next) || !/[0-9]/.test(form.next)) {
      setError("The new password needs at least 8 characters, with a letter and a number.")
      return
    }
    if (form.next !== form.repeat) {
      setError("The two new passwords do not match.")
      return
    }

    setError("")
    setIsSaving(true)
    try {
      await authRepository.changePassword(form.current, form.next)
      toast.success("Password changed. Sign in with the new one.")
      onChanged()
    } catch (failure: any) {
      const data = failure?.response?.data
      setError(data?.errors?.[0]?.message || data?.message || "The password could not be changed.")
      setIsSaving(false)
    }
  }

  const field = (label: string, key: keyof typeof noPassword, autoComplete: string) => (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-brand-muted">{label}</span>
      <input
        type="password"
        required
        autoComplete={autoComplete}
        value={form[key]}
        onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
        className="h-11 w-full rounded-[8px] border border-border bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-gold"
      />
    </label>
  )

  return (
    <details className="rounded-xl border border-border p-4">
      <summary className="cursor-pointer text-sm font-bold text-brand-navy">Change password</summary>
      <form onSubmit={save} className="mt-3 space-y-3">
        {field("Current password", "current", "current-password")}
        {field("New password", "next", "new-password")}
        {field("New password again", "repeat", "new-password")}
        {error && <p className="text-sm text-status-emergency" role="alert">{error}</p>}
        <AdminButton type="submit" className="w-full" disabled={isSaving}>{isSaving ? "Saving..." : "Save new password"}</AdminButton>
      </form>
    </details>
  )
}

export default function MyProfileScreen() {
  const { user, logout } = useAuthStore()
  const [techData, setTechData] = React.useState<Technician | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)

  React.useEffect(() => {
    const fetchProfile = async () => {
      if (!user?.id) return;
      try {
        // a helper has no technician record
        if (user.role === UserRole.TECHNICIAN) {
          const data = await technicianRepository.getMyProfile();
          setTechData(data);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchProfile();
  }, [user])

  if (isLoading) return <InlineLoader className="h-screen" />;

  const isFieldStaff = user?.role === UserRole.TECHNICIAN || user?.role === UserRole.HELPER;

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-20">
      <div className="flex flex-col items-center text-center pt-6">
        <div className="size-24 bg-brand-navy rounded-3xl flex items-center justify-center text-brand-gold mb-4 shadow-xl border-4 border-white">
          <User size={48} />
        </div>
        <h1 className="text-2xl font-bold text-brand-navy">{user?.name}</h1>
        <p className="text-sm text-brand-muted font-bold uppercase tracking-widest">
          {techData?.employeeId ? `${techData.employeeId} • ` : ""}{techData?.designation || user?.role?.replace(/_/g, ' ')}
        </p>
        <div className="mt-4">
          <StatusBadge status="completed" className="px-4 py-1.5 text-xs">
            {(techData?.status || 'Active').replace(/-/g, ' ').toUpperCase()}
          </StatusBadge>
        </div>
      </div>

      {isFieldStaff && (
        <div className="grid grid-cols-2 gap-4">
          <AdminCard className="p-4 text-center">
            <p className="text-[10px] font-bold text-brand-muted uppercase tracking-widest mb-1">Today's Jobs</p>
            <h3 className="text-xl font-bold text-brand-navy">{techData?.todayJobCount || 0}</h3>
            <p className="text-[10px] text-brand-muted font-bold mt-1">Assigned today</p>
          </AdminCard>
          <AdminCard className="p-4 text-center">
            <p className="text-[10px] font-bold text-brand-muted uppercase tracking-widest mb-1">Your Rating</p>
            <div className="flex items-center justify-center gap-1">
              <Star size={16} className="text-status-pending fill-status-pending" />
              <h3 className="text-xl font-bold text-brand-navy">{techData?.performance.avgRating || 'Not rated'}</h3>
            </div>
            <p className="text-[10px] text-brand-muted font-bold mt-1">Based on feedback</p>
          </AdminCard>
        </div>
      )}

      <AdminCard className="p-6 space-y-6">
        {isFieldStaff && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-brand-navy/5 rounded-lg text-brand-navy">
              <MapPin size={18} />
            </div>
            <div>
              <p className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">Home zone</p>
              <p className="text-sm font-bold text-brand-navy">{techData?.branch || 'Not assigned'}</p>
            </div>
          </div>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-brand-navy/5 rounded-lg text-brand-navy">
                <ShieldCheck size={18} />
              </div>
              <div>
                <p className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">SLA Compliance</p>
                <p className="text-sm font-bold text-status-completed">{techData?.performance.slaCompliance ? `${techData.performance.slaCompliance}%` : "No data"}</p>
              </div>
            </div>
        </div>
        )}

        <div className={cn("space-y-4", isFieldStaff && "pt-6 border-t border-border")}>
          <h4 className="text-xs font-bold text-brand-navy uppercase tracking-widest">Account Settings</h4>
          {isFieldStaff
            ? <p className="text-sm text-brand-muted">To change your PIN, ask your manager to reset it.</p>
            : <ChangePassword onChanged={logout} />}
          <button 
            onClick={logout}
            className="w-full flex items-center justify-between p-4 bg-status-emergency/5 rounded-xl hover:bg-status-emergency/10 transition-colors group"
          >
            <div className="flex items-center gap-3">
              <LogOut size={18} className="text-status-emergency" />
              <span className="text-sm font-bold text-status-emergency">Log out</span>
            </div>
          </button>
        </div>
      </AdminCard>

      <div className="p-4 bg-brand-navy text-brand-gold rounded-2xl flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-brand-gold/20 rounded-lg">
            <AlertCircle size={20} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest">Emergency?</p>
            <p className="text-sm text-white">Call the operations desk</p>
          </div>
        </div>
        <AdminButton 
          size="sm" 
          className="bg-brand-gold text-brand-navy font-bold"
          onClick={() => window.location.href = 'tel:+911800266596'}
        >
          Call Now
        </AdminButton>
      </div>
    </div>
  )
}
