'use client'

import React, { useState, useEffect, useRef } from 'react'
import {
  Bell,
  Search,
  Menu,
  LogOut,
  User,
  CheckCheck,
  ChevronDown,
  ShoppingBag,
  AlertTriangle,
  Star,
  ExternalLink,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'
import { Badge } from './Badge'

interface TopBarProps {
  onToggleMobileMenu: () => void
}

export function TopBar({ onToggleMobileMenu }: TopBarProps) {
  const { user, shop, logout } = useAuth()
  const navigate = useNavigate()
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifications, setNotifications] = useState<any[]>([])
  const [isNotifOpen, setIsNotifOpen] = useState(false)
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)

  const notifRef = useRef<HTMLDivElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)

  const fetchNotifs = async () => {
    try {
      const res = await api.get('/notifications')
      if (res.data.success) {
        setNotifications(res.data.data.notifications.slice(0, 5))
        setUnreadCount(res.data.data.unreadCount)
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    fetchNotifs()
    const timer = setInterval(fetchNotifs, 30000)
    return () => clearInterval(timer)
  }, [])

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleMarkAsRead = async (id: string, link?: string) => {
    try {
      await api.patch(`/notifications/${id}/read`)
      fetchNotifs()
      if (link) {
        setIsNotifOpen(false)
        navigate(link.replace('/farmer', ''))
      }
    } catch {
      // ignore
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/mark-all-read')
      fetchNotifs()
    } catch {
      // ignore
    }
  }

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-gray-800/95 backdrop-blur-md border-b border-gray-100 dark:border-gray-700/80 px-4 sm:px-6 py-3">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Mobile Menu button + Title */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleMobileMenu}
            className="md:hidden p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-xs font-semibold text-gray-400 dark:text-gray-400">Store Status:</span>
            <Badge variant={shop?.isOpen ? 'OPEN' : 'CLOSED'}>
              {shop?.isOpen ? 'Open • Accepting Orders' : 'Closed • Paused'}
            </Badge>
          </div>
        </div>

        {/* Right Actions: Notifications & Profile */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Notification Bell Dropdown */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setIsNotifOpen((prev) => !prev)}
              className="relative p-2 rounded-xl text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition focus:outline-none"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-[#D70F64] text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden z-50 animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-gray-900 dark:text-white">Notifications</h4>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 text-xs font-bold bg-pink-100 text-[#D70F64] rounded-full">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAllRead}
                      className="text-xs font-semibold text-[#D70F64] hover:text-[#BF0E58] transition flex items-center gap-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700">
                  {notifications.length === 0 ? (
                    <div className="p-8 text-center text-xs text-gray-400">
                      No notifications right now
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => handleMarkAsRead(n.id, n.link)}
                        className={`p-3.5 hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition flex items-start gap-3 ${
                          !n.isRead ? 'bg-pink-50/40 dark:bg-pink-950/20' : ''
                        }`}
                      >
                        <div className="p-2 rounded-xl bg-pink-100 text-[#D70F64] dark:bg-pink-950/50 dark:text-pink-300 shrink-0 mt-0.5">
                          {n.type === 'NEW_ORDER' && <ShoppingBag className="w-4 h-4" />}
                          {n.type === 'LOW_STOCK' && <AlertTriangle className="w-4 h-4" />}
                          {n.type === 'REVIEW' && <Star className="w-4 h-4" />}
                          {!['NEW_ORDER', 'LOW_STOCK', 'REVIEW'].includes(n.type) && (
                            <Bell className="w-4 h-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                            {n.title}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mt-0.5">
                            {n.message}
                          </p>
                          <span className="text-[10px] text-gray-400 mt-1 block">
                            {new Date(n.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#D70F64] shrink-0 mt-2" />
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className="p-3 border-t border-gray-100 dark:border-gray-700 text-center bg-gray-50 dark:bg-gray-750">
                  <button
                    onClick={() => {
                      setIsNotifOpen(false)
                      navigate('/notifications')
                    }}
                    className="text-xs font-bold text-[#D70F64] hover:underline"
                  >
                    View All Notifications
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* User Profile Menu */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setIsUserMenuOpen((prev) => !prev)}
              className="flex items-center gap-2 p-1.5 pl-2.5 rounded-full border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
            >
              <div className="w-7 h-7 rounded-full bg-[#D70F64] text-white flex items-center justify-center font-bold text-xs">
                {user?.fullName?.charAt(0) || 'F'}
              </div>
              <span className="text-xs font-bold text-gray-800 dark:text-gray-200 hidden sm:inline max-w-[120px] truncate">
                {user?.fullName?.split(' ')[0] || 'Farmer'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>

            {isUserMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 py-2 z-50 animate-in fade-in zoom-in-95">
                <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-700">
                  <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                    {user?.fullName}
                  </p>
                  <p className="text-[11px] text-gray-400 truncate">{user?.email}</p>
                  <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-pink-100 text-[#D70F64]">
                    FARMER ROLE
                  </span>
                </div>

                <button
                  onClick={() => {
                    setIsUserMenuOpen(false)
                    navigate('/settings')
                  }}
                  className="w-full px-4 py-2 text-left text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2"
                >
                  <User className="w-4 h-4 text-gray-400" />
                  Shop Settings & Hours
                </button>

                <button
                  onClick={() => {
                    setIsUserMenuOpen(false)
                    logout()
                  }}
                  className="w-full px-4 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 border-t border-gray-100 dark:border-gray-700 mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
