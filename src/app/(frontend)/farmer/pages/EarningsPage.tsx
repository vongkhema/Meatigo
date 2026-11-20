'use client'

import React, { useState, useEffect } from 'react'
import {
  DollarSign,
  Wallet,
  ArrowUpRight,
  Download,
  Calendar,
  Building,
  CreditCard,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
} from 'lucide-react'
import { Badge } from '../components/Badge'
import { Modal } from '../components/Modal'
import { StatCard } from '../components/StatCard'
import { useToast } from '../context/ToastContext'
import api from '../services/api'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'

export function EarningsPage() {
  const toast = useToast()
  const [timeframe, setTimeframe] = useState<'day' | 'week' | 'month'>('day')
  const [data, setData] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Request Payout Modal
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false)
  const [payoutForm, setPayoutForm] = useState({
    amount: '',
    bankName: 'ABA Bank',
    accountNumber: '',
    accountName: '',
    note: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchEarnings = async () => {
    try {
      setIsLoading(true)
      const res = await api.get(`/earnings?timeframe=${timeframe}`)
      if (res.data.success) {
        setData(res.data.data)
      }
    } catch {
      toast.error('Failed to load earnings metrics.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchEarnings()
  }, [timeframe])

  const handleExportCsv = async () => {
    try {
      toast.info('Generating CSV report...')
      const res = await api.get('/earnings/export', { responseType: 'blob' })
      const blob = new Blob([res.data], { type: 'text/csv' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `meatigo-farmer-settlement-${Date.now()}.csv`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      toast.success('Earnings report exported!')
    } catch {
      toast.error('Failed to export CSV.')
    }
  }

  const handleOpenPayoutModal = () => {
    setPayoutForm({
      amount: data?.metrics?.availableBalance?.toString() || '50.00',
      bankName: 'ABA Bank',
      accountNumber: '001 234 567',
      accountName: 'PICH SOPHEA',
      note: 'Scheduled farm payout settlement',
    })
    setIsPayoutModalOpen(true)
  }

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault()
    const amt = parseFloat(payoutForm.amount)
    if (isNaN(amt) || amt <= 0) {
      toast.error('Please enter a valid payout amount greater than $0.')
      return
    }

    if (amt > (data?.metrics?.availableBalance || 0)) {
      toast.error(`Amount exceeds available balance ($${data?.metrics?.availableBalance.toFixed(2)}).`)
      return
    }

    try {
      setIsSubmitting(true)
      const res = await api.post('/earnings/payout', {
        amount: amt,
        bankName: payoutForm.bankName,
        accountNumber: payoutForm.accountNumber,
        accountName: payoutForm.accountName,
        note: payoutForm.note,
      })
      if (res.data.success) {
        toast.success(`Payout request for $${amt.toFixed(2)} submitted successfully!`)
        setIsPayoutModalOpen(false)
        fetchEarnings()
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to submit payout request.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const metrics = data?.metrics || {
    grossSales: 0,
    commissionRate: 10,
    platformCommission: 0,
    netEarnings: 0,
    availableBalance: 0,
    paidPayouts: 0,
    pendingPayouts: 0,
  }

  return (
    <div className="space-y-6">
      {/* Title & CSV Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            Earnings & Settlements
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Transparent revenue tracking, platform commissions, and direct bank payouts
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleExportCsv}
            className="px-3.5 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 font-bold text-xs rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition flex items-center gap-2 shadow-sm"
          >
            <Download className="w-4 h-4 text-gray-400" />
            Export CSV
          </button>

          <button
            onClick={handleOpenPayoutModal}
            disabled={metrics.availableBalance <= 0}
            className="px-4 py-2 bg-[#D70F64] hover:bg-[#BF0E58] text-white font-bold text-xs rounded-xl shadow-lg shadow-pink-500/25 transition flex items-center gap-1.5 disabled:opacity-50"
          >
            <ArrowUpRight className="w-4 h-4" />
            Request Payout
          </button>
        </div>
      </div>

      {/* 4 Financial Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Gross Sales"
          value={`$${metrics.grossSales.toFixed(2)}`}
          icon={DollarSign}
          colorScheme="pink"
          subtitle="Total completed sales"
        />
        <StatCard
          title={`Platform Fee (${metrics.commissionRate}%)`}
          value={`$${metrics.platformCommission.toFixed(2)}`}
          icon={Wallet}
          colorScheme="amber"
          subtitle="Meatigo service & delivery"
        />
        <StatCard
          title="Net Farm Earnings"
          value={`$${metrics.netEarnings.toFixed(2)}`}
          icon={CheckCircle2}
          colorScheme="emerald"
          subtitle="After commissions"
        />
        <StatCard
          title="Available for Payout"
          value={`$${metrics.availableBalance.toFixed(2)}`}
          icon={CreditCard}
          colorScheme="blue"
          subtitle={`Pending: $${metrics.pendingPayouts.toFixed(2)}`}
        />
      </div>

      {/* Earnings Chart Section */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              Revenue Breakdown
            </h3>
            <p className="text-xs text-gray-400">
              Comparative visualization of Gross Sales vs Net Earnings
            </p>
          </div>

          <div className="bg-gray-100 dark:bg-gray-700/60 p-1 rounded-xl flex items-center text-xs font-bold">
            <button
              onClick={() => setTimeframe('day')}
              className={`px-3 py-1.5 rounded-lg transition ${
                timeframe === 'day'
                  ? 'bg-white dark:bg-gray-800 text-[#D70F64] shadow-sm'
                  : 'text-gray-500 dark:text-gray-300'
              }`}
            >
              Daily (7d)
            </button>
            <button
              onClick={() => setTimeframe('week')}
              className={`px-3 py-1.5 rounded-lg transition ${
                timeframe === 'week'
                  ? 'bg-white dark:bg-gray-800 text-[#D70F64] shadow-sm'
                  : 'text-gray-500 dark:text-gray-300'
              }`}
            >
              Weekly (4w)
            </button>
            <button
              onClick={() => setTimeframe('month')}
              className={`px-3 py-1.5 rounded-lg transition ${
                timeframe === 'month'
                  ? 'bg-white dark:bg-gray-800 text-[#D70F64] shadow-sm'
                  : 'text-gray-500 dark:text-gray-300'
              }`}
            >
              Monthly (6m)
            </button>
          </div>
        </div>

        <div className="h-64 sm:h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.chartSeries || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" opacity={0.5} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#9CA3AF' }} />
              <YAxis tick={{ fontSize: 11, fill: '#9CA3AF' }} tickFormatter={(v) => `$${v}`} />
              <Tooltip
                formatter={(val: any) => [`$${Number(val).toFixed(2)}`]}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #E5E7EB',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="gross" name="Gross Sales" fill="#FBCFE8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="net" name="Net Earnings" fill="#D70F64" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Payout History Table */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">Payout History</h3>
            <p className="text-xs text-gray-400">Withdrawal batches sent to your registered bank account</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 dark:bg-gray-750 text-gray-500 uppercase tracking-wider text-[11px] font-bold border-b border-gray-100 dark:border-gray-700">
              <tr>
                <th className="px-5 py-3.5">Requested Date</th>
                <th className="px-4 py-3.5">Amount</th>
                <th className="px-4 py-3.5">Bank Account</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Processed Date</th>
                <th className="px-4 py-3.5">Note / Batch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-750">
              {(!data?.payouts || data.payouts.length === 0) ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-gray-400">
                    No payout requests yet.
                  </td>
                </tr>
              ) : (
                data.payouts.map((pay: any) => (
                  <tr key={pay.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-750/50 transition">
                    <td className="px-5 py-3.5 font-mono text-gray-600 dark:text-gray-300">
                      {new Date(pay.requestedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3.5 font-black text-sm text-gray-900 dark:text-white">
                      ${pay.amount.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-bold text-gray-800 dark:text-gray-200 block">
                        {pay.bankName}
                      </span>
                      <span className="text-[11px] font-mono text-gray-400">
                        {pay.accountNumber} ({pay.accountName})
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={pay.status}>{pay.status}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-gray-500">
                      {pay.processedAt ? new Date(pay.processedAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-gray-500 max-w-xs truncate">
                      {pay.note || 'Regular withdrawal'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Request Payout Modal */}
      <Modal
        isOpen={isPayoutModalOpen}
        onClose={() => setIsPayoutModalOpen(false)}
        title="Request Earnings Payout"
        description={`Available balance to withdraw: $${metrics.availableBalance.toFixed(2)}`}
        maxWidth="sm"
      >
        <form onSubmit={handleRequestPayout} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Withdrawal Amount (USD) *
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-gray-400 text-sm">
                $
              </span>
              <input
                type="number"
                step="0.01"
                min="1"
                max={metrics.availableBalance}
                required
                value={payoutForm.amount}
                onChange={(e) => setPayoutForm({ ...payoutForm, amount: e.target.value })}
                className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm font-bold text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Destination Bank *
            </label>
            <select
              value={payoutForm.bankName}
              onChange={(e) => setPayoutForm({ ...payoutForm, bankName: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            >
              <option value="ABA Bank">ABA Bank (National Bank of Canada Group)</option>
              <option value="Canadia Bank">Canadia Bank</option>
              <option value="ACLEDA Bank">ACLEDA Bank</option>
              <option value="Wing Bank">Wing Bank</option>
              <option value="Bakong KHQR">Bakong National KHQR Settlement</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Account Number *
            </label>
            <input
              type="text"
              required
              value={payoutForm.accountNumber}
              onChange={(e) => setPayoutForm({ ...payoutForm, accountNumber: e.target.value })}
              placeholder="e.g. 001 234 567"
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs font-mono text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Account Holder Name *
            </label>
            <input
              type="text"
              required
              value={payoutForm.accountName}
              onChange={(e) => setPayoutForm({ ...payoutForm, accountName: e.target.value })}
              placeholder="e.g. PICH SOPHEA"
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs uppercase font-bold text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Note (Optional)
            </label>
            <input
              type="text"
              value={payoutForm.note}
              onChange={(e) => setPayoutForm({ ...payoutForm, note: e.target.value })}
              placeholder="Weekly meat settlement..."
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setIsPayoutModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-gray-600 dark:text-gray-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-bold text-white bg-[#D70F64] hover:bg-[#BF0E58] rounded-xl shadow-md shadow-pink-500/20"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Payout Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
