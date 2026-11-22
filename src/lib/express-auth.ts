import 'server-only'

import axios from 'axios'
import { cookies } from 'next/headers'

import type { AppUserView } from '@/lib/auth-types'

const TOKEN_COOKIE = 'meatigo-token'
const MAX_AGE = 60 * 60 * 2 // matches the 15-minute token from the API

const http = axios.create({
  baseURL: process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL,
  timeout: 15000,
})

export class ExpressAuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ExpressAuthError'
  }
}

type ApiUser = {
  id: string
  name: string
  email: string
  role: 'CUSTOMER' | 'STAFF' | 'ADMIN'
}

const toUserView = (user: ApiUser): AppUserView => ({
  id: user.id,
  fullName: user.name,
  email: user.email,
  accountType: user.role === 'ADMIN' ? 'admin' : 'customer',
  sellerStatus: 'not-applicable',
})

const apiMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    if (!error.response) return 'Cannot reach the server. Please try again.'
    return error.response.data?.error?.message ?? fallback
  }
  return fallback
}

const setToken = async (token: string) => {
  const store = await cookies()
  store.set(TOKEN_COOKIE, token, {
    httpOnly: true,
    maxAge: MAX_AGE,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  })
}

export const expressAuth = {
  async signUp(details: {
    fullName: string
    email: string
    password: string
    accountType: AppUserView['accountType']
  }) {
    if (details.accountType === 'seller') {
      throw new ExpressAuthError('Seller accounts are not available yet.')
    }
    try {
      const { data } = await http.post('/auth/register', {
        name: details.fullName,
        email: details.email,
        password: details.password,
      })
      await setToken(data.data.token)
      return toUserView(data.data.user)
    } catch (error) {
      throw new ExpressAuthError(apiMessage(error, 'We could not create your account.'))
    }
  },

  async login({ email, password }: { email: string; password: string }) {
    try {
      const { data } = await http.post('/auth/login', { email, password })
      await setToken(data.data.token)
      return toUserView(data.data.user)
    } catch (error) {
      throw new ExpressAuthError(apiMessage(error, 'The email or password is incorrect.'))
    }
  },

  async logout() {
    const store = await cookies()
    store.delete(TOKEN_COOKIE)
  },

  async currentUser(): Promise<AppUserView | null> {
    const token = (await cookies()).get(TOKEN_COOKIE)?.value
    if (!token) return null
    try {
      const { data } = await http.get('/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
      return toUserView(data.data.user)
    } catch {
      return null
    }
  },
}
