'use client'

import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Loader2 } from 'lucide-react'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#D70F64] flex items-center justify-center shadow-lg shadow-pink-500/20 animate-pulse">
            <Loader2 className="w-6 h-6 text-white animate-spin" />
          </div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Loading Meatigo Vendor Hub...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated || user?.role !== 'FARMER') {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <>{children}</>
}
