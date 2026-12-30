/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { RefreshCw } from "lucide-react"
import { AdminCard } from "@/components/shared/Cards"
import { InlineLoader } from "@/components/shared/Layout"
import { AdminButton } from "@/components/shared/AdminButton"
import { systemRepository, SystemHealth } from "@/core/network/system-repository"

export default function SystemHealthDashboard() {
  const [health, setHealth] = React.useState<SystemHealth | null>(null)
  const [failed, setFailed] = React.useState(false)

  const load = () => {
    setFailed(false)
    systemRepository.getSystemHealth().then(setHealth).catch(() => setFailed(true))
  }

  React.useEffect(load, [])

  if (!health && !failed) return <InlineLoader className="h-screen" />

  const figures = health ? [
    ["Open alerts", health.openAlertCount],
    ["Offline changes waiting to sync", health.pendingOfflineSyncCount],
    ["Payment callbacks waiting to retry", health.pendingWebhookRetryCount],
    ["Feature flags switched on", health.enabledFeatureFlagCount],
  ] : []

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-brand-navy">System Health</h1>
        <AdminButton variant="outline" icon={<RefreshCw size={18} />} onClick={load}>Refresh</AdminButton>
      </div>

      <AdminCard className="p-6">
        <p className="text-lg font-bold text-brand-navy">{failed || !health ? "The server did not answer" : `Status: ${health.status}`}</p>
        {health && health.criticalTriggerCodes.length > 0 && (
          <p className="mt-2 text-sm text-brand-navy">Critical: {health.criticalTriggerCodes.join(", ")}</p>
        )}
      </AdminCard>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {figures.map(([label, value]) => (
          <AdminCard key={label} className="p-6">
            <p className="text-[10px] font-bold uppercase tracking-widest text-brand-muted">{label}</p>
            <p className="mt-2 text-3xl font-bold text-brand-navy">{value}</p>
          </AdminCard>
        ))}
      </div>
    </div>
  )
}
