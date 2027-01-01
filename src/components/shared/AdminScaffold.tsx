/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { motion, AnimatePresence } from "motion/react"
import { cn } from "@/lib/utils"
import { useAuthStore } from "@/store/auth-store"
import { useRBAC } from "@/core/auth/RBACProvider"
import { authRepository } from "@/core/network/auth-repository"
import { useSystemUX } from "@/core/system/SystemUXProvider"
import { useLocation, useNavigate, Link } from "react-router-dom"
import { 
  Bell, 
  Search, 
  Menu, 
  WifiOff, 
  LogOut, 
  User, 
  Settings, 
  ChevronLeft,
  ChevronRight,
  X,
  ShieldAlert
} from "lucide-react"
import { AdminBottomSheet } from "@/components/shared/Pickers"
import { AdminButton } from "@/components/shared/AdminButton"
import { RoleBadge } from "@/components/shared/Badges"
import { getNavigationForRole } from "../../../app/navigation/menu"

// Pages that have no menu entry of their own belong to the first of these the role has.
const SECTION_OWNERS: Record<string, string[]> = {
  scheduling: ["operations", "dispatch"],
  "job-reports": ["operations", "dispatch"],
  estimates: ["operations", "billing"],
  "work-orders": ["operations"],
  amc: ["customers", "operations"],
  equipment: ["customers", "operations"],
  warranty: ["customers", "operations"],
  attendance: ["team"],
  finance: ["billing"],
  governance: ["settings"],
}

type SectionPage = { label: string; path: string; module: Parameters<ReturnType<typeof useRBAC>["canView"]>[0] }

const SECTION_PAGES: SectionPage[][] = [
  [
    { label: "Overview", path: "/operations/dashboard", module: "operations" },
    { label: "Dispatch", path: "/operations/dispatch", module: "operations" },
    { label: "Live map", path: "/operations/map", module: "operations" },
    { label: "SLA alerts", path: "/operations/sla-alerts", module: "operations" },
    { label: "Scheduling", path: "/scheduling", module: "scheduling" },
    { label: "Shifts", path: "/scheduling/shifts", module: "scheduling" },
    { label: "AMC visits", path: "/scheduling/amc", module: "scheduling" },
  ],
  [
    { label: "Technicians", path: "/team", module: "team" },
    { label: "Availability", path: "/team/availability", module: "team" },
    { label: "Attendance", path: "/attendance", module: "attendance" },
  ],
  [
    { label: "Receivables", path: "/billing/dashboard", module: "billing" },
    { label: "Invoices", path: "/billing/invoices", module: "billing" },
    { label: "Finance", path: "/finance/dashboard", module: "finance" },
    { label: "Payments", path: "/finance/payments", module: "finance" },
    { label: "Receipts", path: "/finance/receipts", module: "finance" },
    { label: "Tax", path: "/finance/tax", module: "finance" },
  ],
  [
    { label: "Overview", path: "/inventory", module: "inventory" },
    { label: "Catalog", path: "/inventory/catalog", module: "inventory" },
    { label: "Requests", path: "/inventory/requests", module: "inventory" },
    { label: "Orders", path: "/inventory/orders", module: "inventory" },
    { label: "Suppliers", path: "/inventory/suppliers", module: "inventory" },
    { label: "Stock ledger", path: "/inventory/ledger", module: "inventory" },
  ],
  [
    { label: "Overview", path: "/support/dashboard", module: "support" },
    { label: "Tickets", path: "/support/tickets", module: "support" },
    { label: "Feedback", path: "/support/feedback", module: "support" },
  ],
]

export function AdminScaffold({ children }: { children: React.ReactNode }) {
  const { user, refreshToken, logout } = useAuthStore()
  const { canView, effectiveRole, isViewingAsRole, viewAsRole, exitViewAsRole } = useRBAC()
  const { isOnline } = useSystemUX()
  const location = useLocation()
  const navigate = useNavigate()
  const [isProfileOpen, setIsProfileOpen] = React.useState(false)
  const [isSearchOpen, setIsSearchOpen] = React.useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false)

  const activeRole = effectiveRole || user?.role
  const navItems = getNavigationForRole(activeRole).filter((item) => canView(item.module))

  // The section the user is in: the menu path that best matches the address,
  // or else the section that owns the page.
  const { canOpen } = useRBAC()
  const matches = (path: string) => location.pathname === path || location.pathname.startsWith(path + "/")
  const root = location.pathname.split("/")[1]
  const activeId = (
    [...navItems].sort((x, y) => y.path.length - x.path.length).find((item) => matches(item.path)) ??
    navItems.find((item) => item.path.split("/")[1] === root) ??
    (SECTION_OWNERS[root] ?? []).map((id) => navItems.find((item) => item.id === id)).find(Boolean)
  )?.id

  const subNav = (SECTION_PAGES.find((pages) => pages.some((page) => matches(page.path))) ?? [])
    .filter((page) => canView(page.module) && canOpen(page.path))
  const subNavActive = [...subNav].sort((x, y) => y.path.length - x.path.length).find((page) => matches(page.path))?.path
  const showSettingsCrumb =
    (root === "settings" || root === "governance") &&
    location.pathname !== "/settings" &&
    activeId === "settings" &&
    navItems.some((item) => item.id === "settings")

  // Copy each column heading onto its cells, for the phone card layout in index.css.
  const mainRef = React.useRef<HTMLElement>(null)
  React.useEffect(() => {
    const main: HTMLElement | null = mainRef.current
    if (!main) return
    const label = () =>
      main.querySelectorAll("table").forEach((table: HTMLTableElement) => {
        const heads = Array.from(table.querySelectorAll("thead th") as NodeListOf<HTMLElement>, (th: HTMLElement) => th.textContent?.trim() ?? "")
        ;(table.querySelectorAll("tbody tr") as NodeListOf<HTMLTableRowElement>).forEach((row: HTMLTableRowElement) =>
          (Array.from(row.cells) as HTMLTableCellElement[]).forEach((cell: HTMLTableCellElement, index: number) => {
            const text = index > 0 && cell.colSpan === 1 ? heads[index] : ""
            if (text && cell.dataset.label !== text) cell.dataset.label = text
          })
        )
      })
    label()
    const observer = new MutationObserver(label)
    observer.observe(main, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [Boolean(user)])

  if (!user) return <>{children}</>

  const handleLogout = async () => {
    try {
      if (refreshToken) {
        await authRepository.logout(refreshToken)
      }
    } catch (error) {
      console.error("Remote logout failed", error)
    } finally {
      logout()
    }
  }

  return (
    <div className="min-h-screen bg-brand-white flex flex-col pb-20 md:pb-0 md:pl-20 lg:pl-64">
      {/* Connectivity Banner */}
      <AnimatePresence>
        {!isOnline && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-status-urgent text-white text-[10px] font-bold uppercase tracking-widest py-1.5 flex items-center justify-center gap-2 sticky top-0 z-[60]"
          >
            <WifiOff size={12} />
            Offline Mode — Viewing Cached Data
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isViewingAsRole && viewAsRole && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-[#f97316] text-white text-[10px] font-bold uppercase tracking-widest py-2 flex items-center justify-center gap-3 sticky top-0 z-[60]"
          >
            <ShieldAlert size={14} />
            Viewing as {viewAsRole.displayName}
            <button
              onClick={() => void exitViewAsRole()}
              className="rounded-full bg-white/20 px-3 py-1 hover:bg-white/30 transition-colors"
            >
              Exit View
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* App Bar */}
      <header className="h-16 bg-brand-surface border-b border-border flex items-center justify-between px-4 md:px-8 sticky top-0 z-50 shadow-sm">
        <div className="flex items-center gap-3">
          {navItems.length > 5 && (
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden p-2 hover:bg-brand-navy/5 rounded-xl transition-colors"
            >
              <Menu size={24} className="text-brand-navy" />
            </button>
          )}
          <div className="hidden md:flex lg:hidden items-center gap-2">
            <div className="size-8 bg-brand-navy rounded-lg flex items-center justify-center text-brand-gold font-bold text-lg">C</div>
            <span className="font-bold text-brand-navy tracking-tight">COOLZO</span>
          </div>
          <div className="h-6 w-px bg-border mx-2 hidden md:block lg:hidden" />
        </div>

        <div className="flex items-center gap-2 md:gap-4">
          <button 
            onClick={() => setIsSearchOpen(true)}
            className="p-2 hover:bg-brand-navy/5 rounded-full text-brand-navy transition-colors"
          >
            <Search size={20} />
          </button>
          <button
            onClick={() => navigate('/settings/master/notifications')}
            className="p-2 hover:bg-brand-navy/5 rounded-full text-brand-navy transition-colors relative"
            aria-label="Notifications"
          >
            <Bell size={20} />
          </button>
          <button 
            onClick={() => setIsProfileOpen(true)}
            className="size-9 bg-brand-navy/5 rounded-full flex items-center justify-center text-brand-navy font-bold text-sm border border-brand-navy/10 hover:border-brand-gold transition-all"
          >
            {user.name.split(' ').map(n => n[0]).join('')}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main ref={mainRef} className="flex-1 min-w-0 p-4 md:p-8">
        {showSettingsCrumb && (
          <Link to="/settings" className="mb-3 inline-flex min-h-11 md:min-h-8 items-center gap-1 text-sm font-semibold text-brand-muted hover:text-brand-navy">
            <ChevronLeft size={16} />
            Settings
          </Link>
        )}
        {subNav.length > 1 && (
          <nav aria-label="Section pages" className="mb-4 flex flex-wrap gap-2">
            {subNav.map((page) => (
              <Link
                key={page.path}
                to={page.path}
                aria-current={page.path === subNavActive ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 md:min-h-9 items-center rounded-[8px] border px-3 text-sm font-semibold whitespace-nowrap transition-colors",
                  page.path === subNavActive
                    ? "border-brand-navy bg-brand-navy text-white"
                    : "border-border bg-brand-surface text-brand-navy hover:bg-brand-navy/5"
                )}
              >
                {page.label}
              </Link>
            ))}
          </nav>
        )}
        {children}
      </main>

      {/* Bottom Navigation (Mobile) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-brand-surface border-t border-border h-16 px-1 flex items-stretch z-50 shadow-[0_-4px_12px_rgba(0,0,0,0.05)]">
        {navItems.slice(0, 5).map((item) => {
          const isActive = item.id === activeId
          return (
            <Link
              key={item.id}
              to={item.path}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex-1 min-w-0 h-full flex flex-col items-center justify-center gap-0.5",
                isActive ? "text-brand-navy font-bold" : "text-brand-muted font-medium"
              )}
            >
              <span className={cn("px-3 py-1 rounded-full", isActive && "bg-brand-navy text-brand-gold")}>
                {item.icon}
              </span>
              <span className="max-w-full truncate text-xs">{item.label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Side Navigation (Desktop) */}
      <nav className="hidden md:flex flex-col fixed left-0 top-0 bottom-0 w-20 lg:w-64 bg-brand-navy z-50 transition-all">
        <SidebarContent navItems={navItems} logout={handleLogout} activeId={activeId} />
      </nav>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-brand-navy/60 backdrop-blur-sm z-[60] md:hidden"
            />
            <motion.div 
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed left-0 top-0 bottom-0 w-72 bg-brand-navy z-[70] md:hidden flex flex-col shadow-2xl"
            >
              <div className="flex items-center justify-between p-6 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <div className="size-8 bg-brand-gold rounded-lg flex items-center justify-center text-brand-navy font-bold text-xl">C</div>
                  <span className="font-bold text-white tracking-widest">COOLZO</span>
                </div>
                <button onClick={() => setIsMobileMenuOpen(false)} className="text-white/60 hover:text-white">
                  <X size={24} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-4">
                <SidebarContent 
                  navItems={navItems} 
                  logout={handleLogout} 
                  activeId={activeId}
                  onItemClick={() => setIsMobileMenuOpen(false)}
                  isMobile
                />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Profile Quick Panel */}
      <AdminBottomSheet
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        title="Account Profile"
        className="bg-brand-navy text-white md:!left-auto md:!right-6 md:!bottom-6 md:!w-[400px] md:!max-w-[calc(100vw-3rem)] md:!rounded-2xl"
      >
        <div className="space-y-6">
          <div className="flex items-center gap-4 p-4 bg-white/10 rounded-2xl">
            <div className="size-16 bg-brand-gold rounded-2xl flex items-center justify-center text-brand-navy text-2xl font-bold shadow-lg">
              {user.name.split(' ').map(n => n[0]).join('')}
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">{user.name}</h3>
              <p className="text-sm text-white/60 mb-1">{user.email}</p>
              <RoleBadge role={user.role} className="border-white/20 bg-white/15 text-white" />
            </div>
          </div>

          <div className="space-y-2">
            <button 
              onClick={() => {
                navigate('/profile')
                setIsProfileOpen(false)
              }}
              className="flex items-center justify-between w-full p-4 hover:bg-white/5 rounded-xl transition-all group text-left"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/10 rounded-lg text-brand-gold"><User size={18} /></div>
                <span className="text-sm font-bold text-white">Personal Details</span>
              </div>
              <ChevronRight size={16} className="text-white/40 group-hover:translate-x-1 transition-transform" />
            </button>
            <button 
              onClick={() => {
                navigate('/settings/master/notifications')
                setIsProfileOpen(false)
              }}
              className="flex items-center justify-between w-full p-4 hover:bg-white/5 rounded-xl transition-all group text-left"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/10 rounded-lg text-brand-gold"><Settings size={18} /></div>
                <span className="text-sm font-bold text-white">Notification Preferences</span>
              </div>
              <ChevronRight size={16} className="text-white/40 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          <AdminButton 
            variant="outline"
            fullWidth 
            onClick={async () => {
              await handleLogout()
              setIsProfileOpen(false)
            }}
            className="border-white/20 text-white hover:bg-status-emergency hover:border-status-emergency transition-all"
            iconLeft={<LogOut size={18} />}
          >
            Sign Out Securely
          </AdminButton>
        </div>
      </AdminBottomSheet>

      {/* Global Search Overlay */}
      <AnimatePresence>
        {isSearchOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-brand-navy/95 backdrop-blur-md z-[100] p-6 flex flex-col items-center"
          >
            <button 
              onClick={() => setIsSearchOpen(false)}
              className="absolute top-6 right-6 p-2 text-white/60 hover:text-white transition-colors"
            >
              <X size={32} />
            </button>

            <div className="w-full max-w-2xl mt-20 space-y-8">
              <div className="relative">
                <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-brand-gold size-8" />
                <input 
                  autoFocus
                  placeholder="Search SR#, Customer, Technician..."
                  className="w-full bg-white/10 border-b-2 border-brand-gold/30 focus:border-brand-gold py-6 pl-20 pr-8 text-2xl text-white placeholder:text-white/20 outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h4 className="text-[10px] font-bold text-brand-gold uppercase tracking-[0.2em]">Recent Searches</h4>
                  <div className="space-y-2">
                    {['SR-99281', 'Rajesh Kumar', 'AC Leakage Mumbai'].map((term) => (
                      <button key={term} className="flex items-center gap-3 text-white/60 hover:text-white transition-colors w-full text-left">
                        <Search size={14} />
                        <span className="text-sm font-medium">{term}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-4">
                  <h4 className="text-[10px] font-bold text-brand-gold uppercase tracking-[0.2em]">Quick Actions</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <button className="p-4 bg-white/5 rounded-xl text-white text-xs font-bold hover:bg-white/10 transition-all text-center">New Request</button>
                    <button className="p-4 bg-white/5 rounded-xl text-white text-xs font-bold hover:bg-white/10 transition-all text-center">Add Customer</button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function SidebarContent({ navItems, logout, activeId, onItemClick, isMobile }: any) {
  return (
    <>
      {!isMobile && (
        <div className="h-16 flex items-center px-6 mb-8">
          <div className="size-8 bg-brand-gold rounded-lg flex items-center justify-center text-brand-navy font-bold text-xl">C</div>
          <span className="ml-3 font-bold text-white tracking-widest hidden lg:block">COOLZO ADMIN</span>
        </div>
      )}

      <div className="flex-1 px-3 space-y-2">
        {navItems.map((item: any) => {
          const isActive = item.id === activeId
          return (
            <Link 
              key={item.id} 
              to={item.path}
              onClick={onItemClick}
              className={cn(
                "flex items-center gap-4 px-3 py-3 rounded-xl transition-all group",
                isActive 
                  ? "bg-brand-gold text-brand-navy shadow-lg shadow-brand-gold/20" 
                  : "text-brand-muted hover:bg-white/5 hover:text-white"
              )}
            >
              <div className={cn(
                "transition-transform group-hover:scale-110",
                isActive ? "text-brand-navy" : "text-brand-muted"
              )}>
                {item.icon}
              </div>
              <span className={cn(
                "text-sm font-bold uppercase tracking-widest",
                !isMobile && "hidden lg:block"
              )}>
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>

    </>
  )
}
