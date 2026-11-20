'use client'

import React, { useState, useEffect } from 'react'
import {
  Boxes,
  Plus,
  Minus,
  RefreshCw,
  History,
  AlertTriangle,
  CheckCircle2,
  TrendingDown,
  Layers,
  Edit3,
} from 'lucide-react'
import { Badge } from '../components/Badge'
import { Modal } from '../components/Modal'
import { useToast } from '../context/ToastContext'
import api from '../services/api'

export function InventoryPage() {
  const toast = useToast()
  const [inventory, setInventory] = useState<any[]>([])
  const [summary, setSummary] = useState({
    totalProducts: 0,
    inStockCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  })
  const [logs, setLogs] = useState<any[]>([])
  const [activeTab, setActiveTab] = useState<'stocks' | 'logs'>('stocks')
  const [isLoading, setIsLoading] = useState(true)

  // Restock / Quick Edit Modal
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null)
  const [adjustMode, setAdjustMode] = useState<'restock' | 'set' | 'threshold'>('restock')
  const [adjustQty, setAdjustQty] = useState('10')
  const [adjustReason, setAdjustReason] = useState('RESTOCK')
  const [adjustNote, setAdjustNote] = useState('')
  const [thresholdVal, setThresholdVal] = useState('5')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchInventory = async () => {
    try {
      setIsLoading(true)
      const [invRes, logsRes] = await Promise.all([
        api.get('/inventory'),
        api.get('/inventory/logs'),
      ])
      if (invRes.data.success) {
        setInventory(invRes.data.data.items)
        setSummary(invRes.data.data.summary)
      }
      if (logsRes.data.success) {
        setLogs(logsRes.data.data)
      }
    } catch {
      toast.error('Failed to load inventory.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchInventory()
  }, [])

  const handleQuickAdjust = async (product: any, delta: number) => {
    try {
      const res = await api.post(`/inventory/adjust/${product.id}`, {
        changeQty: delta,
        reason: delta > 0 ? 'QUICK_RESTOCK' : 'SPOILAGE_LOSS',
        note: `Quick button click (${delta > 0 ? '+' : ''}${delta} ${product.unit})`,
      })
      if (res.data.success) {
        toast.success(`Updated ${product.name} stock.`)
        fetchInventory()
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to update stock.')
    }
  }

  const handleOpenRestockModal = (product: any, mode: 'restock' | 'set' | 'threshold') => {
    setSelectedProduct(product)
    setAdjustMode(mode)
    setAdjustQty(mode === 'set' ? product.stockQty.toString() : '10')
    setThresholdVal(product.lowStockThreshold.toString())
    setAdjustReason(mode === 'restock' ? 'RESTOCK' : 'INVENTORY_AUDIT')
    setAdjustNote('')
  }

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProduct) return

    try {
      setIsSubmitting(true)
      const payload: any = {
        reason: adjustReason,
        note: adjustNote.trim(),
      }

      if (adjustMode === 'restock') {
        payload.changeQty = parseInt(adjustQty) || 0
      } else if (adjustMode === 'set') {
        payload.setQty = parseInt(adjustQty) || 0
      } else if (adjustMode === 'threshold') {
        payload.lowStockThreshold = parseInt(thresholdVal) || 5
      }

      const res = await api.post(`/inventory/adjust/${selectedProduct.id}`, payload)
      if (res.data.success) {
        toast.success(`Inventory for ${selectedProduct.name} saved.`)
        setSelectedProduct(null)
        fetchInventory()
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to adjust inventory.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            Inventory & Stock Control
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Monitor real-time warehouse cuts, intake batches, and historical audit logs
          </p>
        </div>

        <button
          onClick={fetchInventory}
          className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
          title="Refresh Inventory"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#D70F64]' : ''}`} />
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700">
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
            Total Catalog
          </span>
          <p className="text-2xl font-black text-gray-900 dark:text-white mt-1">
            {summary.totalProducts}
          </p>
          <span className="text-[11px] text-gray-400">Tracked items</span>
        </div>

        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
            Optimal Stock
          </span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{summary.inStockCount}</p>
          <span className="text-[11px] text-gray-400">Above alert threshold</span>
        </div>

        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-500">
            Low Stock Alerts
          </span>
          <p className="text-2xl font-black text-amber-500 mt-1">{summary.lowStockCount}</p>
          <span className="text-[11px] text-gray-400">Requires restocking</span>
        </div>

        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700">
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-500">
            Out of Stock
          </span>
          <p className="text-2xl font-black text-rose-500 mt-1">{summary.outOfStockCount}</p>
          <span className="text-[11px] text-gray-400">Zero inventory</span>
        </div>
      </div>

      {/* View Toggle Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-700 pb-1">
        <button
          onClick={() => setActiveTab('stocks')}
          className={`px-4 py-2 text-xs font-bold transition rounded-xl flex items-center gap-2 ${
            activeTab === 'stocks'
              ? 'bg-[#D70F64] text-white shadow-md shadow-pink-500/20'
              : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Boxes className="w-4 h-4" />
          Stock Levels ({inventory.length})
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2 text-xs font-bold transition rounded-xl flex items-center gap-2 ${
            activeTab === 'logs'
              ? 'bg-[#D70F64] text-white shadow-md shadow-pink-500/20'
              : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <History className="w-4 h-4" />
          Stock History Logs ({logs.length})
        </button>
      </div>

      {/* Tab 1: Stock Levels Table */}
      {activeTab === 'stocks' && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-750 text-gray-500 uppercase tracking-wider text-[11px] font-bold border-b border-gray-100 dark:border-gray-700">
                <tr>
                  <th className="px-5 py-3.5">Product & Category</th>
                  <th className="px-4 py-3.5">Stock Progress</th>
                  <th className="px-4 py-3.5">Current Stock</th>
                  <th className="px-4 py-3.5">Threshold</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-750">
                {inventory.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-750/50 transition">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={item.imageUrl || '/categories/poultry.jpg'}
                          alt={item.name}
                          className="w-10 h-10 rounded-xl object-cover border border-gray-100 dark:border-gray-700 shrink-0"
                        />
                        <div>
                          <span className="font-bold text-gray-900 dark:text-white block">
                            {item.name}
                          </span>
                          <span className="text-[11px] text-gray-400">{item.categoryName}</span>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4 w-44">
                      <div className="space-y-1">
                        <div className="w-full bg-gray-100 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              item.status === 'OUT_OF_STOCK'
                                ? 'bg-rose-500 w-0'
                                : item.status === 'LOW_STOCK'
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${item.stockPercentage}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-gray-400 block text-right font-medium">
                          {item.stockPercentage}%
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <span className="font-extrabold text-sm text-gray-900 dark:text-white">
                        {item.stockQty} {item.unit}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <span className="text-gray-500 font-medium">
                        {item.lowStockThreshold} {item.unit}
                      </span>
                      <button
                        onClick={() => handleOpenRestockModal(item, 'threshold')}
                        className="ml-2 text-[10px] text-[#D70F64] hover:underline font-bold"
                      >
                        Edit
                      </button>
                    </td>

                    <td className="px-4 py-4">
                      <Badge variant={item.status}>{item.status.replace(/_/g, ' ')}</Badge>
                    </td>

                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleQuickAdjust(item, -1)}
                          disabled={item.stockQty <= 0}
                          className="w-7 h-7 rounded-lg border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40"
                          title="Reduce 1"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleQuickAdjust(item, 1)}
                          className="w-7 h-7 rounded-lg border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                          title="Add 1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleOpenRestockModal(item, 'restock')}
                          className="px-2.5 py-1 text-xs font-bold text-white bg-[#D70F64] hover:bg-[#BF0E58] rounded-lg transition shadow-sm ml-1"
                        >
                          Restock
                        </button>

                        <button
                          onClick={() => handleOpenRestockModal(item, 'set')}
                          className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg"
                          title="Set Exact Quantity"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Stock Logs Audit Trail */}
      {activeTab === 'logs' && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-750 text-gray-500 uppercase tracking-wider text-[11px] font-bold border-b border-gray-100 dark:border-gray-700">
                <tr>
                  <th className="px-5 py-3.5">Timestamp</th>
                  <th className="px-4 py-3.5">Product</th>
                  <th className="px-4 py-3.5">Adjustment</th>
                  <th className="px-4 py-3.5">Before → After</th>
                  <th className="px-4 py-3.5">Reason</th>
                  <th className="px-4 py-3.5">Audit Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-750">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-750/50 transition">
                    <td className="px-5 py-3.5 font-mono text-gray-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-gray-900 dark:text-white">
                      {log.productName}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`font-black ${
                          log.changeQty > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {log.changeQty > 0 ? `+${log.changeQty}` : log.changeQty} {log.unit}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-gray-500">
                      {log.previousQty} → <span className="font-bold text-gray-800 dark:text-gray-200">{log.newQty}</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                        {log.reason}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-gray-500 max-w-xs truncate">
                      {log.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Restock & Adjustment Modal */}
      {selectedProduct && (
        <Modal
          isOpen={Boolean(selectedProduct)}
          onClose={() => setSelectedProduct(null)}
          title={
            adjustMode === 'restock'
              ? `Intake Restock: ${selectedProduct.name}`
              : adjustMode === 'set'
              ? `Set Exact Stock: ${selectedProduct.name}`
              : `Set Threshold: ${selectedProduct.name}`
          }
          description={`Current warehouse stock: ${selectedProduct.stockQty} ${selectedProduct.unit}`}
          maxWidth="sm"
        >
          <form onSubmit={handleSaveAdjustment} className="space-y-4">
            {adjustMode === 'restock' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Add Quantity ({selectedProduct.unit}) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  placeholder="e.g. 20"
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
                />
              </div>
            )}

            {adjustMode === 'set' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Set Total Inventory ({selectedProduct.unit}) *
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
                />
              </div>
            )}

            {adjustMode === 'threshold' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Low Stock Alert Threshold ({selectedProduct.unit}) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={thresholdVal}
                  onChange={(e) => setThresholdVal(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
                />
              </div>
            )}

            {adjustMode !== 'threshold' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                  Reason for Adjustment
                </label>
                <select
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
                >
                  <option value="RESTOCK">Fresh Intake Restock</option>
                  <option value="INVENTORY_AUDIT">Physical Inventory Audit</option>
                  <option value="RETURN">Customer Return</option>
                  <option value="SPOILAGE_LOSS">Spoilage or Trimming Loss</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Audit Note
              </label>
              <input
                type="text"
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="e.g. Delivery batch from Kampot farm"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-700">
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="px-4 py-2 text-xs font-medium text-gray-600 dark:text-gray-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-bold text-white bg-[#D70F64] hover:bg-[#BF0E58] rounded-xl shadow-md shadow-pink-500/20"
              >
                {isSubmitting ? 'Saving...' : 'Apply Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
