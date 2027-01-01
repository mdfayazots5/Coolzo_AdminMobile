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
import { systemRepository, SystemAlert, SystemHealth } from "@/core/network/system-repository"
import { PageHeader } from "@/components/shared/PageHeader"
import { formatDateTime } from "@/lib/utils"

const ALERT_PAGE_SIZE = 20

// stored codes such as "customer.absent" or "UnhandledException" as words
const inWords = (code: string) => {
  const words = code.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[._-]+/g, " ").toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function OpenAlerts({ total }: { total: number }) {
  const [page, setPage] = React.useState(1)
  const [alerts, setAlerts] = React.useState<SystemAlert[] | null>(null)
  const [failed, setFailed] = React.useState(false)
  const pageCount = Math.max(1, Math.ceil(total / ALERT_PAGE_SIZE))

  React.useEffect(() => {
    setAlerts(null)
    setFailed(false)
    systemRepository.getOpenAlerts(page, ALERT_PAGE_SIZE).then(setAlerts).catch(() => setFailed(true))
  }, [page])

  return (
    <AdminCard className="p-5">
      <h2 className="font-bold text-brand-navy">Open alerts, most serious first</h2>
      {failed && <p className="mt-2 text-sm text-status-emergency">The alerts could not be loaded. Press Check again.</p>}
      {!failed && !alerts && <InlineLoader />}
      {alerts?.length === 0 && <p className="mt-2 text-sm text-brand-muted">No open alerts.</p>}
      <ul className="divide-y divide-border">
        {alerts?.map((alert) => (
          <li key={alert.systemAlertId} className="py-3 [overflow-wrap:anywhere]">
            <p className="text-sm font-bold text-brand-navy">
              <span className={alert.severity === "Critical" ? "text-status-emergency" : ""}>{alert.severity}</span> · {inWords(alert.alertType)}
            </p>
            <p className="line-clamp-3 text-sm text-brand-navy">{alert.message}</p>
            <p className="text-xs text-brand-muted">{formatDateTime(new Date(`${alert.createdDateUtc.replace(/Z$/, "")}Z`))}</p>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2 pt-2">
        <AdminButton variant="outline" size="sm" className="min-h-11" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</AdminButton>
        <p className="text-xs text-brand-muted">Page {page} of {pageCount}</p>
        <AdminButton variant="outline" size="sm" className="min-h-11" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next</AdminButton>
      </div>
    </AdminCard>
  )
}

export default function SystemHealthDashboard() {
  const [health, setHealth] = React.useState<SystemHealth | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [checkedAt, setCheckedAt] = React.useState<Date | null>(null)
  const [showAlerts, setShowAlerts] = React.useState(false)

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
          link: "",
          action: showAlerts ? "Hide the alerts" : "See the alerts",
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
      <PageHeader
        title="System Health"
        subtitle={checkedAt ? `Last checked ${formatDateTime(checkedAt)}` : undefined}
        actions={<AdminButton variant="outline" icon={<RefreshCw size={18} />} onClick={load}>Check again</AdminButton>}
      />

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
          {problem.link ? (
            <Link to={problem.link} className="mt-2 inline-flex min-h-11 items-center font-bold text-brand-navy underline">
              {problem.action}
            </Link>
          ) : (
            <button type="button" aria-expanded={showAlerts} onClick={() => setShowAlerts(!showAlerts)} className="mt-2 inline-flex min-h-11 items-center font-bold text-brand-navy underline">
              {problem.action}
            </button>
          )}
        </AdminCard>
      ))}

      {showAlerts && health && !failed && <OpenAlerts total={health.openAlertCount} />}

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
