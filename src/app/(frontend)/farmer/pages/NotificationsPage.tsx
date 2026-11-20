'use client'

import React, { useState, useEffect } from 'react'
import {
  Bell,
  CheckCheck,
  ShoppingBag,
  AlertTriangle,
  Star,
  Wallet,
  Store,
  ExternalLink,
  RefreshCw,
} from 'lucide-react'
import { useToast } from '../context/ToastContext'
import api from '../services/api'
import { useNavigate } from 'react-router-dom'

export function NotificationsPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState<any[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  const fetchNotifications = async () => {
    try {
      setIsLoading(true)
      const res = await api.get('/notifications')
      if (res.data.success) {
        setNotifications(res.data.data.notifications)
        setUnreadCount(res.data.data.unreadCount)
      }
    } catch {
      toast.error('Failed to load notifications.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchNotifications()
  }, [])

  const handleMarkAsRead = async (notif: any) => {
    try {
      await api.patch(`/notifications/${notif.id}/read`)
      fetchNotifications()
      if (notif.link) {
        navigate(notif.link.replace('/farmer', ''))
      }
    } catch {
      // ignore
    }
  }

  const handleMarkAllRead = async () => {
    try {
      const res = await api.post('/notifications/mark-all-read')
      if (res.data.success) {
        toast.success('All notifications marked as read.')
        fetchNotifications()
      }
    } catch {
      toast.error('Failed to mark all as read.')
    }
  }

  const getIcon = (type: string) => {
    switch (type) {
      case 'NEW_ORDER':
      case 'ORDER_COMPLETED':
        return <ShoppingBag className="w-5 h-5" />
      case 'LOW_STOCK':
        return <AlertTriangle className="w-5 h-5" />
      case 'REVIEW':
        return <Star className="w-5 h-5" />
      case 'PAYOUT_REQUESTED':
        return <Wallet className="w-5 h-5" />
      case 'SHOP_STATUS':
        return <Store className="w-5 h-5" />
      default:
        return <Bell className="w-5 h-5" />
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            Notification Center
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Operational activity feed, customer orders, warehouse alerts, and payment milestones
          </p>
        </div>

        <div className="flex items-center gap-3">
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="px-3.5 py-2 bg-pink-50 dark:bg-pink-950/40 text-[#D70F64] font-bold text-xs rounded-xl hover:bg-pink-100 transition flex items-center gap-1.5 border border-pink-200 dark:border-pink-900"
            >
              <CheckCheck className="w-4 h-4" />
              Mark all as read ({unreadCount})
            </button>
          )}

          <button
            onClick={fetchNotifications}
            className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
            title="Refresh Notifications"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#D70F64]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Notifications List */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden divide-y divide-gray-100 dark:divide-gray-700">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-gray-400">Loading activity feed...</div>
        ) : notifications.length === 0 ? (
          <div className="p-16 text-center">
            <Bell className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300">
              No notifications yet
            </h4>
            <p className="text-xs text-gray-400 mt-1">
              When orders are placed, stock runs low, or reviews arrive, alerts will appear here.
            </p>
          </div>
        ) : (
          notifications.map((notif) => (
            <div
              key={notif.id}
              onClick={() => handleMarkAsRead(notif)}
              className={`p-4 sm:p-5 flex items-start justify-between gap-4 cursor-pointer hover:bg-gray-50/80 dark:hover:bg-gray-750/50 transition ${
                !notif.isRead ? 'bg-pink-50/30 dark:bg-pink-950/20' : ''
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`p-2.5 rounded-xl shrink-0 ${
                    !notif.isRead
                      ? 'bg-[#D70F64] text-white shadow-md shadow-pink-500/25'
                      : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
                  }`}
                >
                  {getIcon(notif.type)}
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <h4
                      className={`text-xs sm:text-sm font-bold text-gray-900 dark:text-white ${
                        !notif.isRead ? 'font-black' : ''
                      }`}
                    >
                      {notif.title}
                    </h4>
                    {!notif.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#D70F64] shrink-0" />
                    )}
                  </div>

                  <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 leading-relaxed">
                    {notif.message}
                  </p>

                  <div className="flex items-center gap-3 mt-2">
                    <span className="text-[11px] text-gray-400 font-mono">
                      {new Date(notif.createdAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                      })}{' '}
                      •{' '}
                      {new Date(notif.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>

                    {notif.link && (
                      <span className="text-[11px] font-bold text-[#D70F64] hover:underline flex items-center gap-1">
                        Go to page <ExternalLink className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {!notif.isRead && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleMarkAsRead(notif)
                  }}
                  className="text-[11px] font-semibold text-gray-400 hover:text-[#D70F64] whitespace-nowrap"
                >
                  Mark read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
