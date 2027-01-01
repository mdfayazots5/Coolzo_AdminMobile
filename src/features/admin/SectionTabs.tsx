import { cn } from "@/lib/utils"

/** One section of a long settings page at a time. */
export function SectionTabs<T extends string>({ tabs, value, onChange }: {
  tabs: { id: T; label: string }[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            "min-h-11 rounded-[8px] border px-4 text-sm font-bold",
            value === tab.id ? "border-brand-navy bg-brand-navy text-white" : "border-border bg-white text-brand-navy"
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
