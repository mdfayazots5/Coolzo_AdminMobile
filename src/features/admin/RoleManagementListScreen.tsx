/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { motion } from "motion/react"
import { SectionHeader, InlineLoader } from "@/components/shared/Layout"
import { AdminCard } from "@/components/shared/Cards"
import { roleRepository, Role } from "@/core/network/role-repository"
import { Shield, Plus, Users, ChevronRight, Lock } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { AdminButton } from "@/components/shared/AdminButton"
import { getApiErrorMessage } from "@/core/network/api-error"
import { useRBAC } from "@/core/auth/RBACProvider"

export default function RoleManagementListScreen() {
  const [roles, setRoles] = React.useState<Role[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [errorMessage, setErrorMessage] = React.useState("")
  const navigate = useNavigate()
  const { canCreate } = useRBAC()
  const [search, setSearch] = React.useState("")
  const [limit, setLimit] = React.useState(8)
  const matching = roles.filter((role) => `${role.name} ${role.description}`.toLowerCase().includes(search.trim().toLowerCase()))

  const loadRoles = React.useCallback(async () => {
    setIsLoading(true)
    setErrorMessage("")

    try {
      const data = await roleRepository.getRoles()
      setRoles(data)
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to load roles right now"))
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void loadRoles()
  }, [loadRoles])

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Role Management</h1>
          <p className="text-sm text-brand-muted">What each role can see and do.</p>
        </div>
        {canCreate("settings") && (
          <AdminButton
            onClick={() => navigate('/settings/roles/create')}
            iconLeft={<Plus size={18} />}
          >
            Create Custom Role
          </AdminButton>
        )}
      </div>

      <input
        type="search"
        aria-label="Search roles"
        placeholder="Search roles"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="h-11 w-full rounded-[8px] border border-border bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-gold"
      />

      <SectionHeader title="Roles" />

      {isLoading ? (
        <InlineLoader />
      ) : errorMessage ? (
        <div className="rounded-3xl border border-destructive/20 bg-destructive/5 p-8 text-center space-y-4">
          <div>
            <h3 className="text-lg font-bold text-brand-navy">Could not load roles</h3>
            <p className="text-sm text-brand-muted">{errorMessage}</p>
          </div>
          <AdminButton onClick={() => void loadRoles()}>Retry</AdminButton>
        </div>
      ) : (
        <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
          {matching.slice(0, limit).map((role, index) => (
            <motion.div
              key={role.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: (index % 8) * 0.05 }}
            >
              <AdminCard 
                onClick={() => navigate(`/settings/roles/${role.id}`)}
                className="p-4 md:p-6 hover:border-brand-gold transition-all cursor-pointer group h-full flex flex-col"
              >
                <div className="flex items-start justify-between md:mb-4">
                  <div className="hidden md:block p-3 bg-brand-navy/5 rounded-2xl text-brand-navy group-hover:bg-brand-navy group-hover:text-brand-gold transition-colors">
                    <Shield size={24} />
                  </div>
                  {role.isSystem && (
                    <div className="flex items-center gap-1 text-[10px] font-bold text-brand-muted uppercase tracking-widest bg-brand-navy/5 px-2 py-1 rounded-full">
                      <Lock size={10} />
                      System
                    </div>
                  )}
                </div>
                
                <h3 className="break-words text-base md:text-lg font-bold text-brand-navy mb-1 md:mb-2">{role.name}</h3>
                <p className="text-sm text-brand-muted mb-3 md:mb-6 flex-1 line-clamp-2 md:line-clamp-none">{role.description}</p>

                <div className="flex items-center justify-between pt-3 md:pt-4 border-t border-border">
                  <div className="flex items-center gap-2">
                    <Users size={16} className="text-brand-muted" />
                    <span className="text-sm font-bold text-brand-navy">{role.userCount} Users</span>
                  </div>
                  <div className="text-brand-muted group-hover:text-brand-gold transition-colors">
                    <ChevronRight size={20} />
                  </div>
                </div>
              </AdminCard>
            </motion.div>
          ))}
        </div>
        {matching.length === 0 && <p className="text-sm text-brand-muted">No role matches your search.</p>}
        {matching.length > limit && (
          <AdminButton variant="outline" size="lg" fullWidth onClick={() => setLimit(limit + 8)}>
            Show more ({matching.length - limit} left)
          </AdminButton>
        )}
        </>
      )}
    </div>
  )
}
