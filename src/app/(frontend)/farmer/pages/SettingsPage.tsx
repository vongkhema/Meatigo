'use client'

import React, { useState, useEffect } from 'react'
import {
  Store,
  Clock,
  MapPin,
  Phone,
  Lock,
  Save,
  Shield,
  CheckCircle2,
  AlertCircle,
  Truck,
  Image as ImageIcon,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import api from '../services/api'
import { Badge } from '../components/Badge'

const WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const

export function SettingsPage() {
  const { shop, updateShopState, toggleMasterOpen } = useAuth()
  const toast = useToast()

  const [activeTab, setActiveTab] = useState<'profile' | 'hours' | 'fulfillment' | 'security'>('profile')
  const [isSaving, setIsSaving] = useState(false)

  // Shop Profile state
  const [profileData, setProfileData] = useState({
    name: '',
    phone: '',
    address: '',
    description: '',
    logo: '',
    coverImage: '',
    prepTimeMinutes: 25,
    deliveryRadiusKm: 15,
    autoAccept: false,
    isOpen: true,
  })

  // Opening hours matrix
  const [openingHours, setOpeningHours] = useState<Record<string, { open: string; close: string; closed: boolean }>>({
    monday: { open: '06:00', close: '19:00', closed: false },
    tuesday: { open: '06:00', close: '19:00', closed: false },
    wednesday: { open: '06:00', close: '19:00', closed: false },
    thursday: { open: '06:00', close: '19:00', closed: false },
    friday: { open: '06:00', close: '19:00', closed: false },
    saturday: { open: '06:00', close: '20:00', closed: false },
    sunday: { open: '06:00', close: '20:00', closed: false },
  })

  // Password Change state
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [isChangingPass, setIsChangingPass] = useState(false)

  useEffect(() => {
    if (shop) {
      setProfileData({
        name: shop.name,
        phone: shop.phone || '',
        address: shop.address || '',
        description: shop.description || '',
        logo: shop.logo || '',
        coverImage: shop.coverImage || '',
        prepTimeMinutes: shop.prepTimeMinutes || 25,
        deliveryRadiusKm: shop.deliveryRadiusKm || 15,
        autoAccept: shop.autoAccept || false,
        isOpen: shop.isOpen !== false,
      })
      if (shop.openingHours) {
        setOpeningHours(shop.openingHours)
      }
    }
  }, [shop])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setIsSaving(true)
      const res = await api.put('/settings', {
        ...profileData,
        openingHours,
      })
      if (res.data.success) {
        updateShopState(res.data.data)
        toast.success('Shop settings updated successfully!')
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to update settings.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleHourChange = (day: string, field: 'open' | 'close' | 'closed', val: any) => {
    setOpeningHours((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: val,
      },
    }))
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!passwordData.currentPassword || !passwordData.newPassword) {
      toast.error('Both current and new password are required.')
      return
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error('New password and confirmation do not match.')
      return
    }

    if (passwordData.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.')
      return
    }

    try {
      setIsChangingPass(true)
      const res = await api.post('/auth/change-password', {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      })
      if (res.data.success) {
        toast.success('Password updated successfully!')
        setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' })
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to change password.')
    } finally {
      setIsChangingPass(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            Shop Settings & Operational Profile
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Configure farm branding, operating hours, preparation buffers, and security
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={shop?.isOpen ? 'OPEN' : 'CLOSED'}>
            {shop?.isOpen ? 'Master Status: OPEN' : 'Master Status: CLOSED'}
          </Badge>
          <button
            onClick={toggleMasterOpen}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl text-white transition ${
              shop?.isOpen ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {shop?.isOpen ? 'Close Store' : 'Open Store'}
          </button>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-700 pb-1 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('profile')}
          className={`px-4 py-2 text-xs font-bold transition rounded-xl flex items-center gap-2 ${
            activeTab === 'profile'
              ? 'bg-[#D70F64] text-white shadow-md shadow-pink-500/20'
              : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Store className="w-4 h-4" />
          Store Profile
        </button>
        <button
          onClick={() => setActiveTab('hours')}
          className={`px-4 py-2 text-xs font-bold transition rounded-xl flex items-center gap-2 ${
            activeTab === 'hours'
              ? 'bg-[#D70F64] text-white shadow-md shadow-pink-500/20'
              : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Clock className="w-4 h-4" />
          Opening Hours (Mon-Sun)
        </button>
        <button
          onClick={() => setActiveTab('fulfillment')}
          className={`px-4 py-2 text-xs font-bold transition rounded-xl flex items-center gap-2 ${
            activeTab === 'fulfillment'
              ? 'bg-[#D70F64] text-white shadow-md shadow-pink-500/20'
              : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Truck className="w-4 h-4" />
          Delivery & Fulfillment
        </button>
        <button
          onClick={() => setActiveTab('security')}
          className={`px-4 py-2 text-xs font-bold transition rounded-xl flex items-center gap-2 ${
            activeTab === 'security'
              ? 'bg-[#D70F64] text-white shadow-md shadow-pink-500/20'
              : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Lock className="w-4 h-4" />
          Password & Security
        </button>
      </div>

      {/* Tab 1: Store Profile */}
      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm space-y-4 max-w-3xl"
        >
          <h3 className="text-base font-bold text-gray-900 dark:text-white pb-3 border-b border-gray-100 dark:border-gray-700">
            Farm Brand Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Farm / Shop Name *
              </label>
              <input
                type="text"
                required
                value={profileData.name}
                onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Contact Phone
              </label>
              <input
                type="text"
                value={profileData.phone}
                onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Physical Farm / Hub Address
            </label>
            <input
              type="text"
              value={profileData.address}
              onChange={(e) => setProfileData({ ...profileData, address: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Store Tagline & Story
            </label>
            <textarea
              rows={3}
              value={profileData.description}
              onChange={(e) => setProfileData({ ...profileData, description: e.target.value })}
              placeholder="Ethically raised livestock and day-catch coastal seafood delivered straight to your door..."
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Shop Logo Preset
              </label>
              <select
                value={profileData.logo}
                onChange={(e) => setProfileData({ ...profileData, logo: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              >
                <option value="/brand/meatigo-icon.svg">Meatigo Default Icon</option>
                <option value="/brand/meatigo-stacked.svg">Meatigo Stacked Emblem</option>
                <option value="/brand/meatigo-horizontal.svg">Horizontal Badge</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Cover Banner Preset
              </label>
              <select
                value={profileData.coverImage}
                onChange={(e) => setProfileData({ ...profileData, coverImage: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              >
                <option value="/imports/meats-by-linz-header-meat.jpg">Highland Farm Pasture</option>
                <option value="/imports/BigOcean_KellySmithStudios-8104-1024x605.jpg">Coastal Catch Haven</option>
                <option value="/categories/red-meat.jpg">Artisan Butcher Cutting Block</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100 dark:border-gray-700 flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 bg-[#D70F64] hover:bg-[#BF0E58] text-white font-bold text-xs rounded-xl shadow-lg shadow-pink-500/25 transition flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              {isSaving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Opening Hours per Weekday */}
      {activeTab === 'hours' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm space-y-4 max-w-3xl"
        >
          <div className="pb-3 border-b border-gray-100 dark:border-gray-700">
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              Weekly Operating Schedule
            </h3>
            <p className="text-xs text-gray-400">
              Orders placed outside opening hours will be scheduled for the next delivery window
            </p>
          </div>

          <div className="space-y-3">
            {WEEKDAYS.map((day) => {
              const schedule = openingHours[day] || { open: '06:00', close: '19:00', closed: false }
              return (
                <div
                  key={day}
                  className={`p-3.5 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                    schedule.closed
                      ? 'bg-gray-50 dark:bg-gray-750 border-gray-200 dark:border-gray-700 opacity-60'
                      : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700'
                  }`}
                >
                  <div className="w-32">
                    <span className="font-bold text-xs text-gray-900 dark:text-white capitalize">
                      {day}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs text-gray-500">
                      <span>Open:</span>
                      <input
                        type="time"
                        disabled={schedule.closed}
                        value={schedule.open}
                        onChange={(e) => handleHourChange(day, 'open', e.target.value)}
                        className="p-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-xs font-mono disabled:opacity-50"
                      />
                    </label>

                    <span className="text-gray-400 text-xs">—</span>

                    <label className="flex items-center gap-1.5 text-xs text-gray-500">
                      <span>Close:</span>
                      <input
                        type="time"
                        disabled={schedule.closed}
                        value={schedule.close}
                        onChange={(e) => handleHourChange(day, 'close', e.target.value)}
                        className="p-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-xs font-mono disabled:opacity-50"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`closed-${day}`}
                      checked={schedule.closed}
                      onChange={(e) => handleHourChange(day, 'closed', e.target.checked)}
                      className="accent-[#D70F64] w-4 h-4"
                    />
                    <label
                      htmlFor={`closed-${day}`}
                      className="text-xs font-bold text-gray-700 dark:text-gray-300 cursor-pointer"
                    >
                      Closed all day
                    </label>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="pt-3 border-t border-gray-100 dark:border-gray-700 flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 bg-[#D70F64] hover:bg-[#BF0E58] text-white font-bold text-xs rounded-xl shadow-lg shadow-pink-500/25 transition flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              {isSaving ? 'Saving...' : 'Save Operating Schedule'}
            </button>
          </div>
        </form>
      )}

      {/* Tab 3: Delivery & Fulfillment */}
      {activeTab === 'fulfillment' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm space-y-4 max-w-3xl"
        >
          <div className="pb-3 border-b border-gray-100 dark:border-gray-700">
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              Fulfillment Parameters
            </h3>
            <p className="text-xs text-gray-400">
              Customize butcher preparation buffers and rider delivery radius
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Average Prep Time (Minutes)
              </label>
              <input
                type="number"
                min="5"
                max="120"
                value={profileData.prepTimeMinutes}
                onChange={(e) =>
                  setProfileData({ ...profileData, prepTimeMinutes: parseInt(e.target.value) || 25 })
                }
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
              <p className="text-[11px] text-gray-400 mt-1">
                Estimated time to butcher, pack in insulated dry-ice, and seal order.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
                Maximum Delivery Radius (KM)
              </label>
              <input
                type="number"
                min="1"
                max="50"
                value={profileData.deliveryRadiusKm}
                onChange={(e) =>
                  setProfileData({ ...profileData, deliveryRadiusKm: parseInt(e.target.value) || 15 })
                }
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
              />
              <p className="text-[11px] text-gray-400 mt-1">
                Cold-chain insulated bike dispatch range from farm hub.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-gray-900 dark:text-white">
                  Auto-Accept Incoming Orders
                </h4>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  When enabled, incoming paid orders immediately shift to "Preparing" status and deduct inventory.
                </p>
              </div>
              <input
                type="checkbox"
                checked={profileData.autoAccept}
                onChange={(e) => setProfileData({ ...profileData, autoAccept: e.target.checked })}
                className="accent-[#D70F64] w-5 h-5 cursor-pointer"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100 dark:border-gray-700 flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 bg-[#D70F64] hover:bg-[#BF0E58] text-white font-bold text-xs rounded-xl shadow-lg shadow-pink-500/25 transition flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              {isSaving ? 'Saving...' : 'Save Fulfillment Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Tab 4: Security & Change Password */}
      {activeTab === 'security' && (
        <form
          onSubmit={handleChangePassword}
          className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm space-y-4 max-w-xl"
        >
          <div className="pb-3 border-b border-gray-100 dark:border-gray-700">
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              Update Farmer Account Password
            </h3>
            <p className="text-xs text-gray-400">
              Ensure your vendor credentials are safe and protected
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Current Password *
            </label>
            <input
              type="password"
              required
              value={passwordData.currentPassword}
              onChange={(e) =>
                setPasswordData({ ...passwordData, currentPassword: e.target.value })
              }
              placeholder="••••••••"
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              New Password * (min 6 characters)
            </label>
            <input
              type="password"
              required
              value={passwordData.newPassword}
              onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
              placeholder="••••••••"
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Confirm New Password *
            </label>
            <input
              type="password"
              required
              value={passwordData.confirmPassword}
              onChange={(e) =>
                setPasswordData({ ...passwordData, confirmPassword: e.target.value })
              }
              placeholder="••••••••"
              className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-[#D70F64] outline-none"
            />
          </div>

          <div className="pt-3 border-t border-gray-100 dark:border-gray-700 flex justify-end">
            <button
              type="submit"
              disabled={isChangingPass}
              className="px-5 py-2.5 bg-[#D70F64] hover:bg-[#BF0E58] text-white font-bold text-xs rounded-xl shadow-lg shadow-pink-500/25 transition flex items-center gap-2"
            >
              <Shield className="w-4 h-4" />
              {isChangingPass ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
