'use client'

import React, { useState, useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Boxes,
  Wallet,
  Star,
  Ticket,
  Settings,
  Bell,
  Store,
  Power,
  ChevronRight,
  ExternalLink,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

interface SidebarProps {
  onCloseMobile?: () => void
}

export function Sidebar({ onCloseMobile }: SidebarProps) {
  const { shop, toggleMasterOpen } = useAuth()
  const [counts, setCounts] = useState<{ newOrders: number; lowStock: number; unreadNotifs: number }>({
    newOrders: 0,
    lowStock: 0,
    unreadNotifs: 0,
  })
  const [isToggling, setIsToggling] = useState(false)

  // Fetch live indicator badges
  useEffect(() => {
    let mounted = true
    const fetchBadges = async () => {
      try {
        const [dashRes, notifRes] = await Promise.all([
          api.get('/dashboard?days=1'),
          api.get('/notifications'),
        ])
        if (mounted) {
          const newOrders = dashRes.data?.data?.kpi?.newOrdersCount || 0
          const lowStock = (dashRes.data?.data?.lowStockAlerts || []).length
          const unreadNotifs = notifRes.data?.data?.unreadCount || 0
          setCounts({ newOrders, lowStock, unreadNotifs })
        }
      } catch {
        // ignore
      }
    }

    fetchBadges()
    const interval = setInterval(fetchBadges, 30000)
    return () => {
      mounted = false
      clearInterval(interval)
    }
  }, [])

  const handleToggleOpen = async () => {
    setIsToggling(true)
    await toggleMasterOpen()
    setIsToggling(false)
  }

  const navItems = [
    { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { name: 'Orders', to: '/orders', icon: ShoppingBag, badge: counts.newOrders, badgeColor: 'bg-[#D70F64] text-white' },
    { name: 'Products', to: '/products', icon: Package },
    { name: 'Inventory', to: '/inventory', icon: Boxes, badge: counts.lowStock, badgeColor: 'bg-amber-500 text-white' },
    { name: 'Earnings', to: '/earnings', icon: Wallet },
    { name: 'Reviews', to: '/reviews', icon: Star },
    { name: 'Promotions', to: '/promotions', icon: Ticket },
    { name: 'Notifications', to: '/notifications', icon: Bell, badge: counts.unreadNotifs, badgeColor: 'bg-pink-500 text-white' },
    { name: 'Shop Settings', to: '/settings', icon: Settings },
  ]

  return (
    <aside className="w-64 bg-white dark:bg-gray-800 border-r border-gray-100 dark:border-gray-700/80 flex flex-col h-full shrink-0 select-none">
      {/* Brand & Store Header */}
      <div className="p-5 border-b border-gray-100 dark:border-gray-700/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D70F64] flex items-center justify-center text-white font-black text-xl shadow-md shadow-pink-500/30 shrink-0">
            M
          </div>
          <div className="overflow-hidden">
            <span className="text-xs font-bold uppercase tracking-wider text-[#D70F64]">
              Seller Portal
            </span>
            <h2 className="text-sm font-bold text-gray-900 dark:text-white truncate">
              {shop?.name || 'My Farm Fresh'}
            </h2>
          </div>
        </div>

        {/* Master Open / Closed Switch Card */}
        <div className="mt-4 p-3 rounded-xl bg-gray-50 dark:bg-gray-700/50 border border-gray-100 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  shop?.isOpen ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                }`}
              />
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                {shop?.isOpen ? 'Store is OPEN' : 'Store is CLOSED'}
              </span>
            </div>
            <button
              onClick={handleToggleOpen}
              disabled={isToggling}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                shop?.isOpen ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  shop?.isOpen ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
          <p className="mt-1 text-[11px] text-gray-400 dark:text-gray-400">
            {shop?.isOpen
              ? 'Accepting live customer orders'
              : 'Paused. Customers cannot place orders.'}
          </p>
        </div>
      </div>

      {/* Nav links */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onCloseMobile}
            className={({ isActive }) =>
              `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                isActive
                  ? 'bg-pink-50 text-[#D70F64] font-bold dark:bg-pink-950/40 dark:text-pink-300 shadow-sm'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/60 hover:text-gray-900 dark:hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className="flex items-center gap-3">
                  <item.icon
                    className={`w-4 h-4 transition-transform group-hover:scale-110 ${
                      isActive ? 'text-[#D70F64]' : 'text-gray-400 dark:text-gray-400'
                    }`}
                  />
                  <span>{item.name}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${item.badgeColor}`}
                  >
                    {item.badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer / Storefront return link */}
      <div className="p-3 border-t border-gray-100 dark:border-gray-700/80">
        <a
          href="/"
          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold text-gray-500 hover:text-[#D70F64] hover:bg-pink-50 dark:hover:bg-pink-950/30 transition group"
        >
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-gray-400 group-hover:text-[#D70F64]" />
            <span>Meatigo Marketplace</span>
          </div>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </aside>
  )
}
