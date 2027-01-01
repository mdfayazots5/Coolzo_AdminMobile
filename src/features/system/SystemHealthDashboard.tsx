/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { Link } from "react-router-dom"
import { RefreshCw } from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { InlineLoader } from "@/components/shared/Layout"
import { AdminButton } from "@/components/shared/AdminButton"
import { systemRepository, SystemHealth } from "@/core/network/system-repository"
import { formatDateTime } from "@/lib/utils"

export default function SystemHealthDashboard() {
  const [health, setHealth] = React.useState<SystemHealth | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [checkedAt, setCheckedAt] = React.useState<Date | null>(null)

  const load = () => {
    setFailed(false)
    systemRepository
      .getSystemHealth()
      .then(setHealth)
      .catch(() => setFailed(true))
      .finally(() => setCheckedAt(new Date()))
  }

  React.useEffect(load, [])

  if (!health && !failed) return <InlineLoader className="h-screen" />

  // Only open alerts and payment updates waiting for a retry make the server report "Degraded".
  const problems = health && !failed
    ? [
        health.openAlertCount > 0 && {
          title: `${health.openAlertCount} alerts have not been dealt with`,
          effect: "Some jobs or customers may be waiting for someone to act.",
          link: "/operations/sla-alerts",
          action: "Check overdue jobs",
        },
        health.pendingWebhookRetryCount > 0 && {
          title: `${health.pendingWebhookRetryCount} payment updates are waiting to be retried`,
          effect: "Some online payments may not show as paid yet.",
          link: "/finance/payments",
          action: "Check payments",
        },
      ].filter((item): item is Exclude<typeof item, false> => Boolean(item))
    : []

  const healthy = !failed && problems.length === 0

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">System Health</h1>
          {checkedAt && <p className="text-sm text-brand-muted">Last checked {formatDateTime(checkedAt)}</p>}
        </div>
        <AdminButton variant="outline" icon={<RefreshCw size={18} />} onClick={load}>Check again</AdminButton>
      </div>

      <AdminCard className={`p-5 border-l-4 ${healthy ? "border-l-status-completed" : "border-l-status-emergency"}`}>
        <p className={`text-lg font-bold ${healthy ? "text-status-completed" : "text-status-emergency"}`}>
          {failed ? "The server did not answer" : healthy ? "Everything is working" : "Needs attention"}
        </p>
        {failed && <p className="mt-1 text-sm text-brand-navy">Check your internet connection, then press Check again.</p>}
      </AdminCard>

      {problems.map((problem) => (
        <AdminCard key={problem.title} className="p-5">
          <p className="font-bold text-brand-navy">{problem.title}</p>
          <p className="mt-1 text-sm text-brand-muted">{problem.effect}</p>
          <Link to={problem.link} className="mt-2 inline-flex min-h-11 items-center font-bold text-brand-navy underline">
            {problem.action}
          </Link>
        </AdminCard>
      ))}

      {health && !failed && (
        <details className="rounded-[12px] border border-border bg-brand-surface p-4">
          <summary className="cursor-pointer text-sm font-bold text-brand-navy">Technical details</summary>
          <dl className="mt-3 space-y-2 text-sm text-brand-navy">
            {[
              ["Offline changes waiting to sync", health.pendingOfflineSyncCount],
              ["Feature switches turned on", health.enabledFeatureFlagCount],
              ["Automatic message triggers set up", health.criticalTriggerCodes.map((code) => code.replace(/\./g, " ")).join(", ") || "None"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-brand-muted">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  )
}
