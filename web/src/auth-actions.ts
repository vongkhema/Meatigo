import type { AppUserView } from '@/lib/auth-types'
import { ApiError, api, clearToken, getToken, setToken } from '@/lib/api'

export type AuthActionResult =
  | { ok: true; user: AppUserView }
  | { ok: false; message: string }

type ApiUser = { id: string; name: string; email: string; role: 'CUSTOMER' | 'STAFF' | 'ADMIN' | 'SELLER'; sellerStatus?: string }

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const toUserView = (user: ApiUser): AppUserView => ({
  id: user.id,
  fullName: user.name,
  email: user.email,
  accountType: user.role === 'ADMIN' ? 'admin' : user.role === 'SELLER' ? 'seller' : 'customer',
  sellerStatus: (user.sellerStatus as AppUserView['sellerStatus']) ?? 'not-applicable',
})

const clean = (formData: FormData, field: string) => String(formData.get(field) ?? '').trim()

const message = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback

export async function createAccountAction(formData: FormData): Promise<AuthActionResult> {
  const fullName = clean(formData, 'fullName')
  const email = clean(formData, 'email').toLowerCase()
  const password = String(formData.get('password') ?? '')
  const wantsSeller = formData.get('seller') === 'on'

  if (fullName.length < 2) return { ok: false, message: 'Enter your full name.' }
  if (!emailPattern.test(email)) return { ok: false, message: 'Enter a valid email address.' }
  if (password.length < 8) return { ok: false, message: 'Password must be at least 8 characters.' }

  try {
    const data = await api<{ token: string; user: ApiUser }>('post', '/auth/register', {
      name: fullName,
      email,
      password,
      seller: wantsSeller,
    })
    setToken(data.token)
    return { ok: true, user: toUserView(data.user) }
  } catch (error) {
    return { ok: false, message: message(error, 'We could not create your account. Please try again.') }
  }
}

export async function loginAction(formData: FormData, portal?: 'admin'): Promise<AuthActionResult> {
  const email = clean(formData, 'email').toLowerCase()
  const password = String(formData.get('password') ?? '')
  if (!emailPattern.test(email) || !password) {
    return { ok: false, message: 'Enter your email and password.' }
  }
  try {
    const data = await api<{ token: string; user: ApiUser }>('post', '/auth/login', {
      email,
      password,
      ...(portal ? { portal } : {}),
    })
    setToken(data.token)
    return { ok: true, user: toUserView(data.user) }
  } catch (error) {
    return { ok: false, message: message(error, 'We could not sign you in. Please try again.') }
  }
}

export async function logoutAction(): Promise<{ ok: true }> {
  clearToken()
  return { ok: true }
}

export async function currentUserAction(): Promise<AppUserView | null> {
  if (!getToken()) return null
  try {
    const data = await api<{ user: ApiUser }>('get', '/auth/me')
    return toUserView(data.user)
  } catch {
    clearToken()
    return null
  }
}
