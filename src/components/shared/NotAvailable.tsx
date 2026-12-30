import { AdminCard } from "@/components/shared/Cards"

export function NotAvailable({ title, reason }: { title: string; reason: string }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-navy">{title}</h1>
      <AdminCard className="p-6">
        <p className="text-sm text-brand-navy">{reason}</p>
      </AdminCard>
    </div>
  )
}
