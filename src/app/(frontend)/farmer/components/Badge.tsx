'use client'

import React from 'react'

export interface BadgeProps {
  variant?:
    | 'NEW'
    | 'PREPARING'
    | 'READY'
    | 'COMPLETED'
    | 'CANCELLED'
    | 'IN_STOCK'
    | 'LOW_STOCK'
    | 'OUT_OF_STOCK'
    | 'PENDING'
    | 'PAID'
    | 'REJECTED'
    | 'ACTIVE'
    | 'INACTIVE'
    | 'OPEN'
    | 'CLOSED'
    | 'DEFAULT'
  children: React.ReactNode
  size?: 'sm' | 'md'
  className?: string
}

export function Badge({ variant = 'DEFAULT', children, size = 'sm', className = '' }: BadgeProps) {
  const sizeClasses = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm'

  let variantStyles = 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'

  switch (variant) {
    case 'NEW':
      variantStyles =
        'bg-pink-100 text-[#D70F64] border border-pink-200 dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800 animate-pulse'
      break
    case 'PREPARING':
      variantStyles =
        'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
      break
    case 'READY':
      variantStyles =
        'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800'
      break
    case 'COMPLETED':
    case 'PAID':
    case 'IN_STOCK':
    case 'ACTIVE':
    case 'OPEN':
      variantStyles =
        'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
      break
    case 'LOW_STOCK':
    case 'PENDING':
      variantStyles =
        'bg-yellow-100 text-yellow-800 border border-yellow-200 dark:bg-yellow-950/60 dark:text-yellow-300 dark:border-yellow-800'
      break
    case 'CANCELLED':
    case 'OUT_OF_STOCK':
    case 'REJECTED':
    case 'INACTIVE':
    case 'CLOSED':
      variantStyles =
        'bg-rose-100 text-rose-800 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
      break
  }

  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold rounded-full uppercase tracking-wider ${sizeClasses} ${variantStyles} ${className}`}
    >
      {children}
    </span>
  )
}
