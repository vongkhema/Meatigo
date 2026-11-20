'use client'

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'
import api from '../services/api'
import { useToast } from './ToastContext'

export interface FarmerUser {
  id: string
  email: string
  fullName: string
  phone?: string | null
  role: 'FARMER' | 'ADMIN' | 'CUSTOMER'
}

export interface FarmerShop {
  id: string
  name: string
  phone?: string | null
  address?: string | null
  logo?: string | null
  coverImage?: string | null
  description?: string | null
  isOpen: boolean
  autoAccept: boolean
  prepTimeMinutes: number
  deliveryRadiusKm: number
  commissionRate: number
  openingHours: Record<string, { open: string; close: string; closed: boolean }>
}

interface AuthContextType {
  user: FarmerUser | null
  shop: FarmerShop | null
  token: string | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (email: string, pass: string) => Promise<boolean>
  register: (data: {
    email: string
    password: string
    fullName: string
    phone?: string
    shopName: string
    shopAddress?: string
  }) => Promise<boolean>
  logout: () => void
  refreshShop: () => Promise<void>
  toggleMasterOpen: () => Promise<boolean>
  updateShopState: (newShop: FarmerShop) => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FarmerUser | null>(null)
  const [shop, setShop] = useState<FarmerShop | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const toast = useToast()

  // Initialize from localStorage
  useEffect(() => {
    try {
      const storedToken = localStorage.getItem('meatigo_farmer_token')
      const storedUser = localStorage.getItem('meatigo_farmer_user')
      const storedShop = localStorage.getItem('meatigo_farmer_shop')

      if (storedToken && storedUser) {
        setToken(storedToken)
        setUser(JSON.parse(storedUser))
        if (storedShop) {
          setShop(JSON.parse(storedShop))
        }

        // Verify with /api/farmer/auth/me
        api
          .get('/auth/me')
          .then((res) => {
            if (res.data.success) {
              setUser(res.data.data.user)
              setShop(res.data.data.shop)
              localStorage.setItem('meatigo_farmer_user', JSON.stringify(res.data.data.user))
              localStorage.setItem('meatigo_farmer_shop', JSON.stringify(res.data.data.shop))
            }
          })
          .catch(() => {
            // Token might be invalid or expired
            localStorage.removeItem('meatigo_farmer_token')
            localStorage.removeItem('meatigo_farmer_user')
            localStorage.removeItem('meatigo_farmer_shop')
            setToken(null)
            setUser(null)
            setShop(null)
          })
          .finally(() => {
            setIsLoading(false)
          })
      } else {
        setIsLoading(false)
      }
    } catch {
      setIsLoading(false)
    }
  }, [])

  const login = useCallback(
    async (email: string, pass: string): Promise<boolean> => {
      try {
        const res = await api.post('/auth/login', { email, password: pass })
        if (res.data.success) {
          const { token: newToken, user: newUser, shop: newShop } = res.data.data
          setToken(newToken)
          setUser(newUser)
          setShop(newShop)
          localStorage.setItem('meatigo_farmer_token', newToken)
          localStorage.setItem('meatigo_farmer_user', JSON.stringify(newUser))
          localStorage.setItem('meatigo_farmer_shop', JSON.stringify(newShop))
          toast.success(`Welcome back, ${newUser.fullName}!`)
          return true
        }
        return false
      } catch (err: any) {
        const msg = err.response?.data?.error || err.message || 'Login failed.'
        toast.error(msg)
        return false
      }
    },
    [toast]
  )

  const register = useCallback(
    async (data: {
      email: string
      password: string
      fullName: string
      phone?: string
      shopName: string
      shopAddress?: string
    }): Promise<boolean> => {
      try {
        const res = await api.post('/auth/register', data)
        if (res.data.success) {
          const { token: newToken, user: newUser, shop: newShop } = res.data.data
          setToken(newToken)
          setUser(newUser)
          setShop(newShop)
          localStorage.setItem('meatigo_farmer_token', newToken)
          localStorage.setItem('meatigo_farmer_user', JSON.stringify(newUser))
          localStorage.setItem('meatigo_farmer_shop', JSON.stringify(newShop))
          toast.success('Registration successful! Welcome to Meatigo Seller Hub.')
          return true
        }
        return false
      } catch (err: any) {
        const msg = err.response?.data?.error || err.message || 'Registration failed.'
        toast.error(msg)
        return false
      }
    },
    [toast]
  )

  const logout = useCallback(() => {
    localStorage.removeItem('meatigo_farmer_token')
    localStorage.removeItem('meatigo_farmer_user')
    localStorage.removeItem('meatigo_farmer_shop')
    setToken(null)
    setUser(null)
    setShop(null)
    toast.info('Logged out successfully.')
    window.location.hash = '#/login'
  }, [toast])

  const refreshShop = useCallback(async () => {
    try {
      const res = await api.get('/settings')
      if (res.data.success) {
        setShop(res.data.data)
        localStorage.setItem('meatigo_farmer_shop', JSON.stringify(res.data.data))
      }
    } catch {
      // ignore
    }
  }, [])

  const toggleMasterOpen = useCallback(async (): Promise<boolean> => {
    try {
      const res = await api.patch('/settings/toggle-open')
      if (res.data.success) {
        setShop(res.data.data)
        localStorage.setItem('meatigo_farmer_shop', JSON.stringify(res.data.data))
        if (res.data.data.isOpen) {
          toast.success('Shop is now OPEN for customer orders.')
        } else {
          toast.info('Shop is now CLOSED. Orders paused.')
        }
        return true
      }
      return false
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to toggle shop status')
      return false
    }
  }, [toast])

  const updateShopState = useCallback((newShop: FarmerShop) => {
    setShop(newShop)
    localStorage.setItem('meatigo_farmer_shop', JSON.stringify(newShop))
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        shop,
        token,
        isLoading,
        isAuthenticated: Boolean(token && user && user.role === 'FARMER'),
        login,
        register,
        logout,
        refreshShop,
        toggleMasterOpen,
        updateShopState,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
