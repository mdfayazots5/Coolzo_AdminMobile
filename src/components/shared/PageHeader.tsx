/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { ArrowLeft } from "lucide-react"

// One page header everywhere: back, title, short subtitle, actions on the right.
export function PageHeader({ title, subtitle, onBack, actions }: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  onBack?: () => void
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="flex shrink-0 items-center justify-center rounded-full p-2 text-brand-navy transition-colors hover:bg-brand-navy/5"
          >
            <ArrowLeft size={20} />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold text-brand-navy">{title}</h1>
          {subtitle && <p className="text-sm text-brand-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
