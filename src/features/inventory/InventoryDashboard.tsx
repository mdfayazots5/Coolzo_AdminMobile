/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { EmptyState, money } from "@/features/billing/shared"
import { AdminCard } from "@/components/shared/Cards"
import { SectionHeader, InlineLoader } from "@/components/shared/Layout"
import { inventoryRepository } from "@/core/network/inventory-repository"
import { 
  Package, 
  AlertTriangle, 
  ClipboardList, 
  Truck, 
  TrendingUp, 
  Plus,
  RefreshCw,
  History,
  FileText
} from "lucide-react"
import { AdminButton } from "@/components/shared/AdminButton"
import { cn } from "@/lib/utils"
import { useNavigate } from "react-router-dom"

type InventoryStats = {
  totalSKUs: number
  totalStockValue: number
  lowStockCount: number
  outOfStockCount: number
  pendingRequests: number
  openPOs: number
}

const EMPTY_STATS: InventoryStats = {
  totalSKUs: 0,
  totalStockValue: 0,
  lowStockCount: 0,
  outOfStockCount: 0,
  pendingRequests: 0,
  openPOs: 0,
}

export default function InventoryDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = React.useState<InventoryStats>(EMPTY_STATS)
  const [lowStockAlerts, setLowStockAlerts] = React.useState<any[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const fetchStats = React.useCallback(async () => {
    setIsLoading(true)
    setErrorMessage(null)

    try {
      // Counted from the same parts and requests the catalogue and queue show, so they cannot disagree.
      const [parts, requests, data] = await Promise.all([
        inventoryRepository.getParts({}),
        inventoryRepository.getPartsRequests({}),
        inventoryRepository.getInventoryStats(),
      ])
      const outOfStock = parts.filter((part) => part.status === "out_of_stock")
      const lowStock = parts.filter((part) => part.status === "low_stock")

      setStats({
        totalSKUs: parts.length,
        totalStockValue: parts.reduce((sum, part) => sum + part.stockQuantity * part.unitCost, 0),
        lowStockCount: lowStock.length,
        outOfStockCount: outOfStock.length,
        pendingRequests: requests.filter((request) => request.status === "pending").length,
        openPOs: Number(data?.openPOs ?? 0),
      })
      setLowStockAlerts([...outOfStock, ...lowStock])
    } catch (error) {
      console.error(error)
      setStats(EMPTY_STATS)
      setLowStockAlerts([])
      setErrorMessage(error instanceof Error ? error.message : "Inventory dashboard data could not be loaded.")
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void fetchStats()
  }, [fetchStats])

  if (isLoading) return <InlineLoader className="h-screen" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Inventory Dashboard</h1>
          <p className="text-sm text-brand-muted">Parts in stock, requests and orders</p>
        </div>
        <div className="flex gap-2">
          <AdminButton 
            variant="outline" 
            icon={errorMessage ? <RefreshCw size={18} /> : <History size={18} />}
            onClick={() => (errorMessage ? void fetchStats() : navigate('/inventory/ledger'))}
          >
            {errorMessage ? "Retry" : "Stock Ledger"}
          </AdminButton>
          <AdminButton icon={<Plus size={18} />} onClick={() => navigate('/inventory/catalog/create')}>Add New Part</AdminButton>
        </div>
      </div>

      {errorMessage ? (
        <AdminCard className="w-full p-5 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-status-emergency">Could not load</p>
              <h2 className="text-xl font-bold text-brand-navy">Inventory data is temporarily unavailable</h2>
              <p className="max-w-2xl break-words text-sm leading-6 text-brand-muted">
                The figures could not be loaded. Try again, or open the parts catalogue.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <AdminButton variant="outline" onClick={() => void fetchStats()}>
                Retry
              </AdminButton>
              <AdminButton onClick={() => navigate('/inventory/catalog')}>
                Open Catalog
              </AdminButton>
            </div>
          </div>
        </AdminCard>
      ) : null}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard label="Total SKUs" value={stats.totalSKUs} icon={<Package size={20} />} color="navy" />
        <StatCard label="Stock Value" value={money(stats.totalStockValue)} icon={<TrendingUp size={20} />} color="gold" />
        <StatCard label="Low Stock" value={stats.lowStockCount} icon={<AlertTriangle size={20} />} color="orange" alert={stats.lowStockCount > 0} />
        <StatCard label="Out of Stock" value={stats.outOfStockCount} icon={<AlertTriangle size={20} />} color="red" alert={stats.outOfStockCount > 0} />
      </div>

      {/* Quick Action Tiles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <ActionTile 
          title="Process Requests" 
          count={stats.pendingRequests} 
          desc="Parts requests waiting for approval"
          icon={<ClipboardList size={24} />}
          onClick={() => navigate('/inventory/requests')}
          color="blue"
        />
        <ActionTile 
          title="Open Purchase Orders" 
          count={stats.openPOs} 
          desc="Track incoming stock from suppliers"
          icon={<Truck size={24} />}
          onClick={() => navigate('/inventory/orders')}
          color="purple"
        />
        <ActionTile 
          title="Supplier Management" 
          desc="Maintain supplier contacts and lead times"
          icon={<FileText size={24} />}
          onClick={() => navigate('/inventory/suppliers')}
          color="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Low Stock Alerts */}
        <AdminCard className="lg:col-span-3 p-8">
          <div className="flex items-center justify-between mb-6">
            <SectionHeader title="Low Stock Alerts" icon={<AlertTriangle size={18} />} />
            <button className="text-xs font-bold text-brand-gold uppercase tracking-widest hover:underline" onClick={() => navigate('/inventory/catalog?status=low_stock')}>View All</button>
          </div>
          <div className="space-y-4">
            {!errorMessage && lowStockAlerts.length === 0 && <EmptyState message="No parts are low or out of stock." />}
            {lowStockAlerts.slice(0, 3).map((item) => (
              <div key={item.id} className="p-4 bg-white border border-border rounded-2xl hover:border-brand-gold transition-all group cursor-pointer">
                <div className="flex justify-between items-start gap-2 mb-2">
                  <p className="min-w-0 line-clamp-2 text-sm font-bold text-brand-navy [overflow-wrap:anywhere]">{item.name}</p>
                  <span className={cn(
                    "shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full text-[8px] font-bold uppercase",
                    item.stockQuantity === 0 ? "bg-status-emergency/10 text-status-emergency" : "bg-status-pending/10 text-status-pending"
                  )}>
                    {item.stockQuantity === 0 ? 'Out of Stock' : 'Low Stock'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-brand-navy">{item.stockQuantity}</span>
                    <span className="text-[10px] text-brand-muted uppercase tracking-widest">/ {item.minReorderLevel} min</span>
                  </div>
                  <AdminButton 
                    size="sm" 
                    variant="outline" 
                    className="h-7 text-[8px] px-2"
                    onClick={() => navigate('/inventory/orders/new')}
                  >
                    Order
                  </AdminButton>
                </div>
              </div>
            ))}
          </div>
          {lowStockAlerts.length > 0 && (
            <AdminButton className="w-full mt-8" onClick={() => navigate('/inventory/orders/new')}>
              Create Purchase Order
            </AdminButton>
          )}
        </AdminCard>
      </div>
    </div>
  )
}

function StatCard({ label, value, icon, color, alert }: any) {
  const colors: any = {
    navy: "bg-brand-navy/5 text-brand-navy",
    gold: "bg-brand-gold/10 text-brand-gold",
    orange: "bg-status-pending/10 text-status-pending",
    red: "bg-status-emergency/10 text-status-emergency"
  };
  return (
    <AdminCard className={cn("p-6", alert && "border-2 border-status-emergency/20")}>
      <div className={cn("size-10 rounded-xl flex items-center justify-center mb-4", colors[color])}>
        {icon}
      </div>
      <p className="text-2xl font-bold text-brand-navy mb-1">{value}</p>
      <p className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">{label}</p>
    </AdminCard>
  )
}

function ActionTile({ title, count, desc, icon, onClick, color }: any) {
  const colors: any = {
    blue: "bg-blue-500/10 text-blue-600",
    purple: "bg-purple-500/10 text-purple-600",
    green: "bg-emerald-500/10 text-emerald-600"
  };
  return (
    <AdminCard 
      onClick={onClick}
      className="p-6 cursor-pointer hover:shadow-xl transition-all group relative overflow-hidden"
    >
      <div className="flex items-start justify-between mb-4">
        <div className={cn("size-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110", colors[color])}>
          {icon}
        </div>
        {count !== undefined && (
          <span className="size-8 bg-brand-navy text-brand-gold rounded-full flex items-center justify-center text-xs font-bold">
            {count}
          </span>
        )}
      </div>
      <h3 className="text-lg font-bold text-brand-navy mb-1">{title}</h3>
      <p className="text-xs text-brand-muted">{desc}</p>
      <div className="absolute top-0 right-0 w-24 h-24 bg-brand-navy/5 -mr-12 -mt-12 rounded-full blur-2xl" />
    </AdminCard>
  )
}
