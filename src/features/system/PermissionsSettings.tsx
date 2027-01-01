/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { AdminCard } from "@/components/shared/Cards"
import { InlineLoader } from "@/components/shared/Layout"
import { systemRepository, DevicePermission } from "@/core/network/system-repository"
import { Shield, MapPin, Camera, Bell, Database } from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn } from "@/lib/utils"

// Asking the browser shows its own Allow / Block question.
const ASK: Record<string, () => Promise<unknown>> = {
  loc: () => new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject)),
  cam: () => navigator.mediaDevices.getUserMedia({ video: true }).then((stream) => stream.getTracks().forEach((track) => track.stop())),
  notif: () => Notification.requestPermission(),
  storage: () => navigator.storage.persist(),
}

export default function PermissionsSettings() {
  const [permissions, setPermissions] = React.useState<DevicePermission[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  const load = React.useCallback(async () => {
    try {
      setPermissions(await systemRepository.getPermissions())
    } catch (error) {
      console.error(error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void load()
  }, [load])

  const allow = async (id: string) => {
    try {
      await ASK[id]?.()
    } catch (error) {
      console.error(error)
    }
    await load()
  }

  if (isLoading) return <InlineLoader className="h-screen" />

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">App Permissions</h1>
        <p className="text-sm text-brand-muted">What this browser lets Coolzo use.</p>
      </div>

      {permissions.map((perm) => (
        <AdminCard key={perm.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="size-11 rounded-2xl flex items-center justify-center shrink-0 bg-brand-navy/5 text-brand-navy">
              <PermissionIcon id={perm.id} />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-brand-navy">{perm.name}</h2>
              <p className="text-sm text-brand-muted">{perm.description}</p>
              {perm.isRequired && <p className="text-xs text-brand-muted">Needed for your work</p>}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <span
              className={cn(
                "text-sm font-bold",
                perm.status === "granted" ? "text-status-completed" : perm.status === "denied" ? "text-status-emergency" : "text-brand-muted"
              )}
            >
              {perm.status === "granted" ? "Allowed" : perm.status === "denied" ? "Blocked" : "Not asked"}
            </span>
            {perm.status === "prompt" && (
              <AdminButton size="lg" onClick={() => void allow(perm.id)}>Allow</AdminButton>
            )}
          </div>
        </AdminCard>
      ))}

      <AdminCard className="p-4">
        <h2 className="font-bold text-brand-navy">To change a blocked or allowed setting</h2>
        <p className="mt-1 text-sm text-brand-muted">
          Select the icon at the left of the web address, open Site settings, change the permission, then reload this page.
        </p>
      </AdminCard>
    </div>
  )
}

function PermissionIcon({ id }: { id: string }) {
  switch (id) {
    case "loc": return <MapPin size={22} />
    case "cam": return <Camera size={22} />
    case "notif": return <Bell size={22} />
    case "storage": return <Database size={22} />
    default: return <Shield size={22} />
  }
}
