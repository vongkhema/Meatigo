'use client'

import React, { useState, useEffect } from 'react'
import {
  Search,
  Calendar,
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  RefreshCw,
  ShoppingBag,
  MapPin,
  Phone,
  User,
  FileText,
  AlertCircle,
  ChevronRight,
  ArrowRight,
} from 'lucide-react'
import { Badge } from '../components/Badge'
import { Modal } from '../components/Modal'
import { useToast } from '../context/ToastContext'
import api from '../services/api'
import { useSearchParams } from 'react-router-dom'

export function OrdersPage() {
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const initialStatus = searchParams.get('status') || 'ALL'
  const [activeTab, setActiveTab] = useState<string>(initialStatus)
  const [searchQuery, setSearchQuery] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(true)

  const [orders, setOrders] = useState<any[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({
    ALL: 0,
    NEW: 0,
    PREPARING: 0,
    READY: 0,
    COMPLETED: 0,
    CANCELLED: 0,
  })
  const [isLoading, setIsLoading] = useState(true)

  // Selected Order for Detail Modal
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null)

  // Reject Reason Modal
  const [rejectOrderId, setRejectOrderId] = useState<string | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchOrders = async (silent = false) => {
    try {
      if (!silent) setIsLoading(true)
      const params: any = {}
      if (activeTab !== 'ALL') params.status = activeTab
      if (searchQuery.trim()) params.search = searchQuery.trim()
      if (dateFrom) params.dateFrom = dateFrom
      if (dateTo) params.dateTo = dateTo

      const res = await api.get('/orders', { params })
      if (res.data.success) {
        setOrders(res.data.data.orders)
        setCounts(res.data.data.counts)

        // If modal open, refresh it
        if (selectedOrder) {
          const fresh = res.data.data.orders.find((o: any) => o.id === selectedOrder.id)
          if (fresh) setSelectedOrder(fresh)
        }
      }
    } catch {
      if (!silent) toast.error('Failed to load orders.')
    } finally {
      if (!silent) setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchOrders()
  }, [activeTab, dateFrom, dateTo])

  // Polling every 30s if autoRefresh is true
  useEffect(() => {
    if (!autoRefresh) return
    const interval = setInterval(() => {
      fetchOrders(true)
    }, 30000)
    return () => clearInterval(interval)
  }, [autoRefresh, activeTab, searchQuery, dateFrom, dateTo])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    fetchOrders()
  }

  const handleUpdateStatus = async (
    orderId: string,
    targetStatus: 'PREPARING' | 'READY' | 'COMPLETED',
    note?: string
  ) => {
    try {
      setIsSubmitting(true)
      const res = await api.patch(`/orders/${orderId}/status`, {
        status: targetStatus,
        note: note || `Order updated to ${targetStatus}`,
      })
      if (res.data.success) {
        const msg =
          targetStatus === 'PREPARING'
            ? 'Order accepted! Inventory deducted and moved to Preparing.'
            : targetStatus === 'READY'
            ? 'Order packed and ready for delivery pick-up.'
            : 'Order completed and delivered to customer!'
        toast.success(msg)
        fetchOrders(true)
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to update order status.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmReject = async () => {
    if (!rejectOrderId || !rejectionReason.trim()) {
      toast.error('Rejection reason is required.')
      return
    }

    try {
      setIsSubmitting(true)
      const res = await api.patch(`/orders/${rejectOrderId}/status`, {
        status: 'CANCELLED',
        rejectionReason: rejectionReason.trim(),
      })
      if (res.data.success) {
        toast.info('Order rejected.')
        setRejectOrderId(null)
        setRejectionReason('')
        fetchOrders(true)
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to reject order.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const tabs = [
    { key: 'ALL', label: 'All Orders' },
    { key: 'NEW', label: 'New' },
    { key: 'PREPARING', label: 'Preparing' },
    { key: 'READY', label: 'Ready' },
    { key: 'COMPLETED', label: 'Completed' },
    { key: 'CANCELLED', label: 'Cancelled' },
  ]

  return (
    <div className="space-y-6">
      {/* Header & Polling Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            Order Management
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Process orders through intake, preparation, packing, and completion
          </p>
        </div>

        {/* 30s Polling Toggle */}
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer bg-white dark:bg-gray-800 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 shadow-sm">
            <span
              className={`w-2 h-2 rounded-full ${
                autoRefresh ? 'bg-emerald-500 animate-ping' : 'bg-gray-400'
              }`}
            />
            <span>Auto-refresh (30s)</span>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="accent-[#D70F64] ml-1"
            />
          </label>

          <button
            onClick={() => fetchOrders()}
            className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
            title="Refresh Orders"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#D70F64]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Tabs with Counts */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key)
              setSearchParams({ status: tab.key })
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 ${
              activeTab === tab.key
                ? 'bg-[#D70F64] text-white shadow-md shadow-pink-500/25'
                : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-750 border border-gray-200/80 dark:border-gray-700'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                activeTab === tab.key
                  ? 'bg-white/20 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
              }`}
            >
              {counts[tab.key] || 0}
            </span>
          </button>
        ))}
      </div>

      {/* Filters Bar: Search & Date Range */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Order # or Customer..."
            className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D70F64]"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-700/50 p-1 rounded-xl border border-gray-200 dark:border-gray-600 text-xs">
            <span className="text-gray-400 pl-2">From:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="bg-transparent text-gray-700 dark:text-gray-200 focus:outline-none py-1 pr-2"
            />
          </div>

          <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-700/50 p-1 rounded-xl border border-gray-200 dark:border-gray-600 text-xs">
            <span className="text-gray-400 pl-2">To:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="bg-transparent text-gray-700 dark:text-gray-200 focus:outline-none py-1 pr-2"
            />
          </div>

          {(searchQuery || dateFrom || dateTo) && (
            <button
              onClick={() => {
                setSearchQuery('')
                setDateFrom('')
                setDateTo('')
              }}
              className="px-3 py-1.5 text-xs text-[#D70F64] hover:underline font-bold"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-8 h-8 rounded-full border-2 border-[#D70F64] border-t-transparent animate-spin mx-auto" />
            <p className="text-xs text-gray-400">Loading orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-16 text-center">
            <ShoppingBag className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300">No orders found</h4>
            <p className="text-xs text-gray-400 mt-1">
              There are no orders matching your current status or filter criteria.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-750 text-gray-500 uppercase tracking-wider text-[11px] font-bold border-b border-gray-100 dark:border-gray-700">
                <tr>
                  <th className="px-5 py-3.5">Order</th>
                  <th className="px-4 py-3.5">Customer & Address</th>
                  <th className="px-4 py-3.5">Items Ordered</th>
                  <th className="px-4 py-3.5">Total Amount</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-750">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-gray-50/70 dark:hover:bg-gray-750/50 transition cursor-pointer"
                    onClick={() => setSelectedOrder(order)}
                  >
                    <td className="px-5 py-4">
                      <span className="font-mono font-bold text-gray-900 dark:text-white block">
                        {order.orderNumber}
                      </span>
                      <span className="text-[11px] text-gray-400">
                        {new Date(order.createdAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                        })}{' '}
                        •{' '}
                        {new Date(order.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </td>

                    <td className="px-4 py-4 max-w-xs">
                      <span className="font-bold text-gray-800 dark:text-gray-200 block truncate">
                        {order.customerName}
                      </span>
                      <span className="text-[11px] text-gray-400 truncate block">
                        {order.customerAddress}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <div className="space-y-0.5">
                        {order.items?.slice(0, 2).map((item: any, i: number) => (
                          <p key={i} className="text-gray-600 dark:text-gray-300 truncate max-w-xs">
                            {item.quantity}x {item.productName}
                          </p>
                        ))}
                        {(order.items?.length || 0) > 2 && (
                          <span className="text-[10px] text-gray-400 font-semibold">
                            +{order.items.length - 2} more item(s)
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <span className="font-black text-gray-900 dark:text-white text-sm">
                        ${order.totalAmount.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-gray-400 block">{order.paymentMethod}</span>
                    </td>

                    <td className="px-4 py-4">
                      <Badge variant={order.status}>{order.status}</Badge>
                    </td>

                    <td className="px-4 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        {order.status === 'NEW' && (
                          <>
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'PREPARING')}
                              disabled={isSubmitting}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition text-[11px] shadow-sm flex items-center gap-1"
                              title="Accept Order"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              Accept
                            </button>
                            <button
                              onClick={() => {
                                setRejectOrderId(order.id)
                                setRejectionReason('')
                              }}
                              className="px-2.5 py-1.5 border border-rose-200 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold rounded-lg transition text-[11px]"
                              title="Reject Order"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {order.status === 'PREPARING' && (
                          <button
                            onClick={() => handleUpdateStatus(order.id, 'READY')}
                            disabled={isSubmitting}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition text-[11px] shadow-sm flex items-center gap-1"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Mark Ready
                          </button>
                        )}

                        {order.status === 'READY' && (
                          <button
                            onClick={() => handleUpdateStatus(order.id, 'COMPLETED')}
                            disabled={isSubmitting}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition text-[11px] shadow-sm flex items-center gap-1"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Complete
                          </button>
                        )}

                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <Modal
          isOpen={Boolean(selectedOrder)}
          onClose={() => setSelectedOrder(null)}
          title={`Order Details: ${selectedOrder.orderNumber}`}
          description={`Placed on ${new Date(selectedOrder.createdAt).toLocaleString()}`}
          maxWidth="lg"
        >
          <div className="space-y-6">
            {/* Status & Quick Action banner */}
            <div className="flex items-center justify-between p-4 rounded-xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700">
              <div>
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">
                  Current Status
                </span>
                <div className="mt-1">
                  <Badge variant={selectedOrder.status} size="md">
                    {selectedOrder.status}
                  </Badge>
                </div>
              </div>

              {/* Status Action Buttons */}
              <div className="flex items-center gap-2">
                {selectedOrder.status === 'NEW' && (
                  <>
                    <button
                      onClick={() => handleUpdateStatus(selectedOrder.id, 'PREPARING')}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition shadow-sm"
                    >
                      Accept & Prepare
                    </button>
                    <button
                      onClick={() => {
                        setRejectOrderId(selectedOrder.id)
                        setRejectionReason('')
                      }}
                      className="px-3 py-2 border border-rose-200 text-rose-600 text-xs font-semibold rounded-xl hover:bg-rose-50"
                    >
                      Reject
                    </button>
                  </>
                )}
                {selectedOrder.status === 'PREPARING' && (
                  <button
                    onClick={() => handleUpdateStatus(selectedOrder.id, 'READY')}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition shadow-sm"
                  >
                    Mark Ready for Dispatch
                  </button>
                )}
                {selectedOrder.status === 'READY' && (
                  <button
                    onClick={() => handleUpdateStatus(selectedOrder.id, 'COMPLETED')}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition shadow-sm"
                  >
                    Mark Completed
                  </button>
                )}
              </div>
            </div>

            {/* Customer & Delivery Information */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-gray-100 dark:border-gray-700 bg-white dark:bg-gray-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" /> Customer Details
                </h4>
                <p className="font-bold text-sm text-gray-900 dark:text-white">
                  {selectedOrder.customerName}
                </p>
                <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-gray-400" />
                  {selectedOrder.customerPhone}
                </p>
                {selectedOrder.notes && (
                  <div className="mt-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs">
                    <span className="font-bold">Customer Note:</span> {selectedOrder.notes}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl border border-gray-100 dark:border-gray-700 bg-white dark:bg-gray-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> Delivery Destination
                </h4>
                <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">
                  {selectedOrder.customerAddress}
                </p>
                <p className="text-[11px] text-gray-400 mt-2">
                  Area: {selectedOrder.deliveryArea || 'Standard City Radius'}
                </p>
                <p className="text-[11px] text-gray-400">
                  Preferred Slot: {selectedOrder.deliverySlot || 'Immediate'}
                </p>
              </div>
            </div>

            {/* Order Items List */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> Item Breakdown
              </h4>
              <div className="border border-gray-100 dark:border-gray-700 rounded-xl overflow-hidden divide-y divide-gray-100 dark:divide-gray-700">
                {selectedOrder.items?.map((item: any, idx: number) => (
                  <div key={idx} className="p-3 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-gray-800 dark:text-gray-200">
                        {item.productName}
                      </span>
                      <p className="text-[11px] text-gray-400">
                        ${item.unitPrice.toFixed(2)} each × {item.quantity}
                      </p>
                    </div>
                    <span className="font-bold text-gray-900 dark:text-white">
                      ${item.lineTotal.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Financial Summary */}
              <div className="mt-3 p-4 bg-gray-50 dark:bg-gray-750 rounded-xl space-y-1.5 text-xs">
                <div className="flex justify-between text-gray-500">
                  <span>Subtotal</span>
                  <span>${selectedOrder.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Delivery Fee</span>
                  <span>${selectedOrder.deliveryFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Platform Fee (Meatigo)</span>
                  <span>-${selectedOrder.commissionFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-black text-sm text-gray-900 dark:text-white pt-2 border-t border-gray-200 dark:border-gray-700">
                  <span>Total Amount</span>
                  <span className="text-[#D70F64]">${selectedOrder.totalAmount.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Status Timeline */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Order Status Timeline
              </h4>
              <div className="space-y-3 pl-2 border-l-2 border-pink-200 dark:border-pink-900 ml-2">
                {selectedOrder.statusHistory?.map((step: any, idx: number) => (
                  <div key={idx} className="relative pl-4">
                    <span className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-[#D70F64]" />
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-gray-900 dark:text-white uppercase">
                        {step.status}
                      </span>
                      <span className="text-[10px] text-gray-400">
                        {new Date(step.occurredAt).toLocaleString()}
                      </span>
                    </div>
                    {step.note && <p className="text-xs text-gray-500 mt-0.5">{step.note}</p>}
                  </div>
                ))}
              </div>
            </div>

            {selectedOrder.rejectionReason && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                <span className="font-bold">Cancellation / Rejection Note:</span>{' '}
                {selectedOrder.rejectionReason}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Rejection Modal */}
      <Modal
        isOpen={Boolean(rejectOrderId)}
        onClose={() => setRejectOrderId(null)}
        title="Reject Customer Order"
        description="Provide a clear cancellation reason for the customer."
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
              placeholder="e.g. Cut is out of stock; Farm delivery suspended today..."
              className="w-full p-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setRejectOrderId(null)}
              className="px-4 py-2 text-xs font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-xl hover:bg-gray-200 transition"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleConfirmReject}
              disabled={isSubmitting || !rejectionReason.trim()}
              className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition disabled:opacity-50"
            >
              {isSubmitting ? 'Rejecting...' : 'Confirm Rejection'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
