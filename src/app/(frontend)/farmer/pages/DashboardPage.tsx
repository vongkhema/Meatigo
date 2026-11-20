'use client'

import React, { useState, useEffect } from 'react'
import {
  DollarSign,
  ShoppingBag,
  Clock,
  Star,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ArrowRight,
  Boxes,
  RefreshCw,
} from 'lucide-react'
import { StatCard } from '../components/StatCard'
import { Badge } from '../components/Badge'
import { Modal } from '../components/Modal'
import { useToast } from '../context/ToastContext'
import api from '../services/api'
import { Link } from 'react-router-dom'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'

export function DashboardPage() {
  const toast = useToast()
  const [rangeDays, setRangeDays] = useState<7 | 30>(7)
  const [data, setData] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Rejection modal state
  const [rejectOrderId, setRejectOrderId] = useState<string | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [isSubmittingReject, setIsSubmittingReject] = useState(false)

  const fetchDashboard = async () => {
    try {
      setIsLoading(true)
      const res = await api.get(`/dashboard?days=${rangeDays}`)
      if (res.data.success) {
        setData(res.data.data)
      }
    } catch (err: any) {
      toast.error('Failed to load dashboard data.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboard()
    const timer = setInterval(fetchDashboard, 30000)
    return () => clearInterval(timer)
  }, [rangeDays])

  const handleAcceptOrder = async (orderId: string) => {
    try {
      const res = await api.patch(`/orders/${orderId}/status`, {
        status: 'PREPARING',
        note: 'Accepted by farmer from live dashboard widget',
      })
      if (res.data.success) {
        toast.success('Order accepted! Stock deducted and marked as Preparing.')
        fetchDashboard()
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to accept order.')
    }
  }

  const handleConfirmReject = async () => {
    if (!rejectOrderId || !rejectionReason.trim()) {
      toast.error('Please provide a reason for rejecting this order.')
      return
    }

    try {
      setIsSubmittingReject(true)
      const res = await api.patch(`/orders/${rejectOrderId}/status`, {
        status: 'CANCELLED',
        rejectionReason: rejectionReason.trim(),
      })
      if (res.data.success) {
        toast.info('Order rejected.')
        setRejectOrderId(null)
        setRejectionReason('')
        fetchDashboard()
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to reject order.')
    } finally {
      setIsSubmittingReject(false)
    }
  }

  if (isLoading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded-lg w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-gray-200 dark:bg-gray-700 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  const kpi = data?.kpi || {
    todayRevenue: 0,
    newOrdersCount: 0,
    inProgressCount: 0,
    avgRating: 5.0,
  }

  return (
    <div className="space-y-6">
      {/* Page Title & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            Vendor Dashboard
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Real-time shop operations, incoming orders, and performance analytics
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* 7d vs 30d toggle */}
          <div className="bg-gray-100 dark:bg-gray-700/60 p-1 rounded-xl flex items-center text-xs font-bold">
            <button
              onClick={() => setRangeDays(7)}
              className={`px-3 py-1.5 rounded-lg transition ${
                rangeDays === 7
                  ? 'bg-white dark:bg-gray-800 text-[#D70F64] shadow-sm'
                  : 'text-gray-500 dark:text-gray-300 hover:text-gray-900'
              }`}
            >
              Last 7 Days
            </button>
            <button
              onClick={() => setRangeDays(30)}
              className={`px-3 py-1.5 rounded-lg transition ${
                rangeDays === 30
                  ? 'bg-white dark:bg-gray-800 text-[#D70F64] shadow-sm'
                  : 'text-gray-500 dark:text-gray-300 hover:text-gray-900'
              }`}
            >
              Last 30 Days
            </button>
          </div>

          <button
            onClick={fetchDashboard}
            className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
            title="Refresh Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Today's Revenue"
          value={`$${kpi.todayRevenue.toFixed(2)}`}
          icon={DollarSign}
          colorScheme="pink"
          subtitle="Orders placed today"
        />
        <StatCard
          title="New Orders"
          value={kpi.newOrdersCount}
          icon={ShoppingBag}
          colorScheme={kpi.newOrdersCount > 0 ? 'pink' : 'emerald'}
          subtitle={kpi.newOrdersCount > 0 ? 'Requires vendor action' : 'All orders accepted'}
        />
        <StatCard
          title="In Progress"
          value={kpi.inProgressCount}
          icon={Clock}
          colorScheme="amber"
          subtitle="Preparing or packed"
        />
        <StatCard
          title="Average Rating"
          value={kpi.avgRating.toFixed(1)}
          icon={Star}
          colorScheme="blue"
          subtitle={`From ${kpi.totalReviewsCount || 0} reviews`}
        />
      </div>

      {/* Main Grid: Sales Chart + Live New Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Chart (2 cols) */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                Revenue & Order Volume
              </h3>
              <p className="text-xs text-gray-400">
                Daily sales trajectory over the last {rangeDays} days
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
              <span className="w-3 h-3 rounded-full bg-[#D70F64] inline-block" />
              <span>Revenue ($)</span>
            </div>
          </div>

          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.chartData || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D70F64" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#D70F64" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" opacity={0.5} />
                <XAxis dataKey="displayDate" tick={{ fontSize: 11, fill: '#9CA3AF' }} />
                <YAxis tick={{ fontSize: 11, fill: '#9CA3AF' }} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  formatter={(val: any) => [`$${Number(val).toFixed(2)}`, 'Revenue']}
                  labelFormatter={(lbl) => `Date: ${lbl}`}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E5E7EB',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#D70F64"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorRev)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live New Orders Widget (1 col) */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D70F64] animate-pulse" />
              <h3 className="text-base font-bold text-gray-900 dark:text-white">Live Orders</h3>
            </div>
            <Link
              to="/orders"
              className="text-xs font-bold text-[#D70F64] hover:underline flex items-center gap-1"
            >
              View all ({data?.kpi?.newOrdersCount || 0})
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-3 flex-1 overflow-y-auto space-y-3 max-h-[310px] pr-1">
            {(!data?.liveNewOrders || data.liveNewOrders.length === 0) ? (
              <div className="h-full flex flex-col items-center justify-center py-10 text-center text-gray-400">
                <ShoppingBag className="w-10 h-10 stroke-[1.5] text-gray-300 dark:text-gray-600 mb-2" />
                <p className="text-xs font-semibold">No pending orders right now</p>
                <p className="text-[11px] text-gray-400 mt-0.5">New orders will ring in here automatically</p>
              </div>
            ) : (
              data.liveNewOrders.map((order: any) => (
                <div
                  key={order.id}
                  className="p-3.5 rounded-xl border border-pink-100 dark:border-pink-950/50 bg-pink-50/30 dark:bg-pink-950/20 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-mono font-bold text-gray-900 dark:text-white">
                        {order.orderNumber}
                      </span>
                      <p className="text-xs text-gray-500 font-medium">{order.customerName}</p>
                    </div>
                    <span className="text-sm font-black text-[#D70F64]">
                      ${order.totalAmount.toFixed(2)}
                    </span>
                  </div>

                  <div className="text-[11px] text-gray-600 dark:text-gray-300 space-y-0.5">
                    {order.items?.map((item: any, idx: number) => (
                      <p key={idx} className="truncate">
                        • {item.quantity}x {item.productName}
                      </p>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => handleAcceptOrder(order.id)}
                      className="flex-1 py-1.5 px-3 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition flex items-center justify-center gap-1 shadow-sm"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      Accept
                    </button>
                    <button
                      onClick={() => {
                        setRejectOrderId(order.id)
                        setRejectionReason('')
                      }}
                      className="py-1.5 px-3 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800 transition flex items-center justify-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Secondary Row: Best Selling Products + Low-Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Best Sellers */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-700 mb-4">
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                Best-Selling Products
              </h3>
              <p className="text-xs text-gray-400">Top farm items ranked by customer volume</p>
            </div>
            <Link to="/products" className="text-xs font-bold text-[#D70F64] hover:underline">
              Manage Menu
            </Link>
          </div>

          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {(!data?.bestSellers || data.bestSellers.length === 0) ? (
              <p className="text-xs text-gray-400 py-6 text-center">No sales data recorded yet.</p>
            ) : (
              data.bestSellers.map((item: any, idx: number) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-6 text-xs font-bold text-gray-400">#{idx + 1}</span>
                    <img
                      src={item.imageUrl || '/categories/poultry.jpg'}
                      alt={item.name}
                      className="w-10 h-10 rounded-xl object-cover border border-gray-100 dark:border-gray-700"
                    />
                    <div>
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate max-w-[200px]">
                        {item.name}
                      </p>
                      <span className="text-[11px] text-gray-400">
                        ${item.price.toFixed(2)} / {item.unit}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-gray-900 dark:text-white">
                      {item.unitsSold} {item.unit}s sold
                    </p>
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      ${item.totalSales.toFixed(2)} total
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-700 mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  Inventory Alerts
                </h3>
                <p className="text-xs text-gray-400">Items nearing or below low-stock threshold</p>
              </div>
            </div>
            <Link to="/inventory" className="text-xs font-bold text-[#D70F64] hover:underline">
              Go to Inventory
            </Link>
          </div>

          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {(!data?.lowStockAlerts || data.lowStockAlerts.length === 0) ? (
              <div className="py-8 text-center text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                ✓ All product stocks are healthy and above threshold!
              </div>
            ) : (
              data.lowStockAlerts.map((item: any) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={item.imageUrl || '/categories/poultry.jpg'}
                      alt={item.name}
                      className="w-10 h-10 rounded-xl object-cover border border-gray-100 dark:border-gray-700"
                    />
                    <div>
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate max-w-[200px]">
                        {item.name}
                      </p>
                      <span className="text-[11px] text-gray-400">
                        Threshold: {item.threshold} {item.unit}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={item.isOutOfStock ? 'OUT_OF_STOCK' : 'LOW_STOCK'}>
                      {item.stockQty} {item.unit}
                    </Badge>
                    <Link
                      to="/inventory"
                      className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 transition text-xs font-bold"
                    >
                      Restock
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Reject Order Reason Modal */}
      <Modal
        isOpen={Boolean(rejectOrderId)}
        onClose={() => setRejectOrderId(null)}
        title="Reject Customer Order"
        description="Please provide a valid reason for cancelling this order so the customer is properly notified."
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5">
              Rejection Reason *
            </label>
            <textarea
              rows={3}
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g., Requested cut is fresh out of stock; Farm closed early due to weather..."
              className="w-full p-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setRejectOrderId(null)}
              className="px-4 py-2 text-xs font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-xl hover:bg-gray-200 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmReject}
              disabled={isSubmittingReject || !rejectionReason.trim()}
              className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition disabled:opacity-50"
            >
              {isSubmittingReject ? 'Rejecting...' : 'Confirm Rejection'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
