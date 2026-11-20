'use client'

import dynamic from 'next/dynamic'
import React from 'react'

const FarmerAppWithNoSSR = dynamic(() => import('../FarmerApp'), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="flex flex-col items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-[#D70F64] flex items-center justify-center text-white font-black text-xl shadow-lg shadow-pink-500/25 animate-pulse">
          M
        </div>
        <p className="text-xs font-bold text-gray-400">Loading Meatigo Vendor Hub...</p>
      </div>
    </div>
  ),
})

export default function FarmerPortalPage() {
  return <FarmerAppWithNoSSR />
}
