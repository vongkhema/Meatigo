'use client'

import React, { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Lock, Mail, Store, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react'

export function LoginPage() {
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  // If already logged in, redirect to dashboard
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true })
    }
  }, [isAuthenticated, navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !password) {
      setErrorMsg('Please enter both email and password.')
      return
    }
    setErrorMsg('')
    setIsLoading(true)

    const success = await login(email, password)
    setIsLoading(false)
    if (success) {
      const from = (location.state as any)?.from?.pathname || '/dashboard'
      navigate(from, { replace: true })
    }
  }

  const handleDemoLogin = async () => {
    setEmail('farmer@meatigo.kh')
    setPassword('farmer123!')
    setIsLoading(true)
    setErrorMsg('')
    const success = await login('farmer@meatigo.kh', 'farmer123!')
    setIsLoading(false)
    if (success) {
      navigate('/dashboard', { replace: true })
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-gray-50 dark:from-gray-900 dark:via-gray-850 dark:to-gray-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#D70F64] text-white shadow-xl shadow-pink-500/25 mb-4">
          <Store className="w-8 h-8" />
        </div>
        <h2 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">
          Meatigo <span className="text-[#D70F64]">Vendor Hub</span>
        </h2>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          Manage your farm shop, live orders, inventory, and settlements
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white dark:bg-gray-800 py-8 px-6 shadow-xl shadow-gray-200/50 dark:shadow-none sm:rounded-3xl border border-gray-100 dark:border-gray-700">
          {errorMsg && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5">
                Farmer Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="farmer@meatigo.kh"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#D70F64] focus:border-transparent text-gray-900 dark:text-white transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                  Password
                </label>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#D70F64] focus:border-transparent text-gray-900 dark:text-white transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3 px-4 rounded-xl font-bold text-white bg-[#D70F64] hover:bg-[#BF0E58] shadow-lg shadow-pink-500/25 transition flex items-center justify-center gap-2 text-sm disabled:opacity-60"
            >
              {isLoading ? 'Signing in...' : 'Sign in to Seller Dashboard'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* 1-Click Demo Farmer Login Button */}
          <div className="mt-5 pt-5 border-t border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={isLoading}
              className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs text-[#D70F64] bg-pink-50 dark:bg-pink-950/40 hover:bg-pink-100 dark:hover:bg-pink-950/60 border border-pink-200 dark:border-pink-800 transition flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-[#D70F64]" />
              1-Click Demo Login (Mondulkiri Farm)
            </button>
            <p className="mt-2 text-center text-[11px] text-gray-400">
              Demo Credentials: <span className="font-mono font-medium">farmer@meatigo.kh</span> / <span className="font-mono font-medium">farmer123!</span>
            </p>
          </div>

          <div className="mt-6 text-center">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              New agricultural vendor or butcher?{' '}
              <Link to="/register" className="font-bold text-[#D70F64] hover:underline">
                Register Your Farm Shop
              </Link>
            </p>
          </div>
        </div>

        <div className="mt-6 text-center">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900 dark:hover:text-white transition"
          >
            ← Back to Meatigo Customer Marketplace
          </a>
        </div>
      </div>
    </div>
  )
}
