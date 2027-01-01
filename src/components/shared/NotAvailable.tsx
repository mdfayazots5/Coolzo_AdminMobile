import { useNavigate } from "react-router-dom"
import { AdminButton } from "@/components/shared/AdminButton"
import { AdminCard } from "@/components/shared/Cards"

export function NotAvailable({ title, reason }: { title: string; reason: string }) {
  const navigate = useNavigate()
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-navy">{title}</h1>
      <AdminCard className="p-6 space-y-4">
        <p className="text-sm text-brand-navy">{reason}</p>
        <div className="flex flex-wrap gap-3">
          <AdminButton variant="secondary" onClick={() => navigate(-1)}>Go back</AdminButton>
          <AdminButton onClick={() => navigate("/dashboard")}>Open dashboard</AdminButton>
        </div>
      </AdminCard>
    </div>
  )
}
