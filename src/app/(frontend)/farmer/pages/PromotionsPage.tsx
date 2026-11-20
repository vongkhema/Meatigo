'use client'

import React, { useState, useEffect } from 'react'
import {
  Ticket,
  Plus,
  Edit2,
  Trash2,
  Calendar,
  Percent,
  DollarSign,
  Tag,
  CheckCircle2,
  XCircle,
  RefreshCw,
} from 'lucide-react'
import { Badge } from '../components/Badge'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useToast } from '../context/ToastContext'
import api from '../services/api'

export function PromotionsPage() {
  const toast = useToast()
  const [promotions, setPromotions] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingPromo, setEditingPromo] = useState<any | null>(null)
  const [formData, setFormData] = useState({
    code: '',
    description: '',
    discountType: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED',
    discountValue: '15',
    minOrderAmount: '20',
    maxDiscount: '10',
    usageLimit: '50',
    startDate: '',
    endDate: '',
    isActive: true,
  })

  // Delete Confirm State
  const [deletePromoId, setDeletePromoId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchPromotions = async () => {
    try {
      setIsLoading(true)
      const res = await api.get('/promotions')
      if (res.data.success) {
        setPromotions(res.data.data)
      }
    } catch {
      toast.error('Failed to load promotions.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchPromotions()
  }, [])

  const handleOpenAddModal = () => {
    setEditingPromo(null)
    setFormData({
      code: '',
      description: '',
      discountType: 'PERCENTAGE',
      discountValue: '10',
      minOrderAmount: '25',
      maxDiscount: '10',
      usageLimit: '100',
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      isActive: true,
    })
    setIsModalOpen(true)
  }

  const handleOpenEditModal = (promo: any) => {
    setEditingPromo(promo)
    setFormData({
      code: promo.code,
      description: promo.description || '',
      discountType: promo.discountType,
      discountValue: promo.discountValue.toString(),
      minOrderAmount: promo.minOrderAmount?.toString() || '0',
      maxDiscount: promo.maxDiscount?.toString() || '',
      usageLimit: promo.usageLimit?.toString() || '',
      startDate: promo.startDate ? new Date(promo.startDate).toISOString().split('T')[0] : '',
      endDate: promo.endDate ? new Date(promo.endDate).toISOString().split('T')[0] : '',
      isActive: promo.isActive,
    })
    setIsModalOpen(true)
  }

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.code || !formData.discountValue) {
      toast.error('Code and discount value are required.')
      return
    }

    try {
      setIsSubmitting(true)
      const payload = {
        code: formData.code.toUpperCase().trim(),
        description: formData.description,
        discountType: formData.discountType,
        discountValue: parseFloat(formData.discountValue),
        minOrderAmount: parseFloat(formData.minOrderAmount) || 0,
        maxDiscount: formData.maxDiscount ? parseFloat(formData.maxDiscount) : null,
        usageLimit: formData.usageLimit ? parseInt(formData.usageLimit) : null,
        startDate: formData.startDate || null,
        endDate: formData.endDate || null,
        isActive: formData.isActive,
      }

      if (editingPromo) {
        await api.put(`/promotions/${editingPromo.id}`, payload)
        toast.success(`Promo code "${payload.code}" updated.`)
      } else {
        await api.post('/promotions', payload)
        toast.success(`Promo code "${payload.code}" created.`)
      }

      setIsModalOpen(false)
      fetchPromotions()
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to save promotion.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleTogglePromo = async (promoId: string) => {
    try {
      const res = await api.patch(`/promotions/${promoId}/toggle`)
      if (res.data.success) {
        toast.info(res.data.data.isActive ? 'Voucher activated.' : 'Voucher paused.')
        fetchPromotions()
      }
    } catch {
      toast.error('Failed to toggle promotion status.')
    }
  }

  const handleDeletePromo = async () => {
    if (!deletePromoId) return
    try {
      setIsSubmitting(true)
      const res = await api.delete(`/promotions/${deletePromoId}`)
      if (res.data.success) {
        toast.success('Promo code deleted.')
        setDeletePromoId(null)
        fetchPromotions()
      }
    } catch {
      toast.error('Failed to delete promotion.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            Vouchers & Promotions
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Boost customer retention and drive sales with custom discount codes
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchPromotions}
            className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
            title="Refresh Promotions"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#D70F64]' : ''}`} />
          </button>

          <button
            onClick={handleOpenAddModal}
            className="px-4 py-2 bg-[#D70F64] hover:bg-[#BF0E58] text-white font-bold text-xs rounded-xl shadow-lg shadow-pink-500/25 transition flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Create Promo Code
          </button>
        </div>
      </div>

      {/* Promotions Table */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-gray-400">Loading vouchers...</div>
        ) : promotions.length === 0 ? (
          <div className="p-16 text-center">
            <Ticket className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300">No active promotions</h4>
            <p className="text-xs text-gray-400 mt-1">
              Create your first discount coupon to incentivize farm marketplace buyers.
            </p>
            <button
              onClick={handleOpenAddModal}
              className="mt-4 px-4 py-2 bg-[#D70F64] text-white text-xs font-bold rounded-xl"
            >
              Create Promo Code
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-750 text-gray-500 uppercase tracking-wider text-[11px] font-bold border-b border-gray-100 dark:border-gray-700">
                <tr>
                  <th className="px-5 py-3.5">Voucher Code</th>
                  <th className="px-4 py-3.5">Discount Offer</th>
                  <th className="px-4 py-3.5">Min Order</th>
                  <th className="px-4 py-3.5">Redemptions</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-750">
                {promotions.map((promo) => (
                  <tr key={promo.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-750/50 transition">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-sm text-[#D70F64] px-2.5 py-1 rounded-lg bg-pink-50 dark:bg-pink-950/40 border border-pink-200 dark:border-pink-900">
                          {promo.code}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-1 max-w-xs truncate">
                        {promo.description || 'Promotional coupon code'}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <span className="font-bold text-gray-900 dark:text-white block">
                        {promo.discountType === 'PERCENTAGE'
                          ? `${promo.discountValue}% OFF`
                          : `$${promo.discountValue.toFixed(2)} OFF`}
                      </span>
                      {promo.maxDiscount && (
                        <span className="text-[10px] text-gray-400">
                          Max cap: ${promo.maxDiscount.toFixed(2)}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-4 text-gray-600 dark:text-gray-300">
                      ${promo.minOrderAmount.toFixed(2)}
                    </td>

                    <td className="px-4 py-4">
                      <span className="font-bold text-gray-900 dark:text-white">
                        {promo.usedCount}
                      </span>
                      <span className="text-gray-400">
                        {promo.usageLimit ? ` / ${promo.usageLimit} max` : ' (Unlimited)'}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <Badge variant={promo.isActive ? 'ACTIVE' : 'INACTIVE'}>
                        {promo.isActive ? 'Active' : 'Paused'}
                      </Badge>
                    </td>

                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleTogglePromo(promo.id)}
                          className={`text-[11px] font-bold px-2 py-1 rounded-lg transition ${
                            promo.isActive
                              ? 'text-amber-600 bg-amber-50 hover:bg-amber-100'
                              : 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100'
                          }`}
                        >
                          {promo.isActive ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(promo)}
                          className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletePromoId(promo.id)}
                          className="p-1.5 text-rose-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Add / Edit Promo Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingPromo ? 'Edit Promotion Voucher' : 'Create Promotion Voucher'}
        description="Configure discount rules, minimum cart basket amount, and redemption limits."
        maxWidth="md"
      >
        <form onSubmit={handleSavePromo} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Coupon Code *
              </label>
              <input
                type="text"
                required
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                placeholder="e.g. MEATIGO15"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs font-mono font-bold uppercase text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Discount Type
              </label>
              <select
                value={formData.discountType}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    discountType: e.target.value as 'PERCENTAGE' | 'FIXED',
                  })
                }
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              >
                <option value="PERCENTAGE">Percentage (% Off)</option>
                <option value="FIXED">Fixed Amount ($ Off)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Discount Value *
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={formData.discountValue}
                onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                placeholder="15"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Min. Order ($)
              </label>
              <input
                type="number"
                min="0"
                value={formData.minOrderAmount}
                onChange={(e) => setFormData({ ...formData, minOrderAmount: e.target.value })}
                placeholder="20"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Usage Limit
              </label>
              <input
                type="number"
                min="1"
                value={formData.usageLimit}
                onChange={(e) => setFormData({ ...formData, usageLimit: e.target.value })}
                placeholder="50"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Description
            </label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="e.g. 15% discount for first-time seafood & beef buyers"
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isActivePromoCheck"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="accent-[#D70F64] w-4 h-4"
            />
            <label htmlFor="isActivePromoCheck" className="text-xs font-bold text-gray-700 dark:text-gray-300">
              Active immediately
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-gray-600 dark:text-gray-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-bold text-white bg-[#D70F64] hover:bg-[#BF0E58] rounded-xl shadow-md shadow-pink-500/20"
            >
              {isSubmitting ? 'Saving...' : editingPromo ? 'Save Voucher' : 'Create Voucher'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Promo Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletePromoId)}
        onClose={() => setDeletePromoId(null)}
        onConfirm={handleDeletePromo}
        title="Delete Voucher"
        message="Are you sure you want to permanently delete this promo code? Customers will no longer be able to redeem it."
        confirmText="Delete Voucher"
        isDestructive={true}
        isLoading={isSubmitting}
      />
    </div>
  )
}
