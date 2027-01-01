import { ChevronLeft } from "lucide-react"

/** Back to the list, looking like the "Settings" link above it. */
export function BackLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-muted hover:text-brand-navy md:min-h-8">
      <ChevronLeft size={16} />
      {label}
    </button>
  )
}
