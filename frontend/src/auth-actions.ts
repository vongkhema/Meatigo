import type { AppUserView } from '@/lib/auth-types'
import { ApiError, api, clearToken, getToken, setToken } from '@/lib/api'

export type AuthActionResult =
  | { ok: true; user: AppUserView }
  | { ok: false; message: string }

type ApiUser = { id: string; name: string; email: string; phone?: string; role: 'CUSTOMER' | 'STAFF' | 'ADMIN' | 'SELLER'; sellerStatus?: string }

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const toUserView = (user: ApiUser): AppUserView => ({
  id: user.id,
  fullName: user.name,
  email: user.email || user.phone || '',
  accountType: user.role === 'ADMIN' ? 'admin' : user.role === 'SELLER' ? 'seller' : 'customer',
  sellerStatus: (user.sellerStatus as AppUserView['sellerStatus']) ?? 'not-applicable',
})

const clean = (formData: FormData, field: string) => String(formData.get(field) ?? '').trim()

const message = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback

export async function createAccountAction(formData: FormData): Promise<AuthActionResult> {
  const fullName = clean(formData, 'fullName')
  const email = clean(formData, 'email').toLowerCase()
  const dial = clean(formData, 'dial').replace(/\D/g, '') || '855'
  const national = clean(formData, 'phone').replace(/\D/g, '')
  // Cambodia keeps the local format; other countries are sent as +<code><number>.
  const phone = dial === '855' ? national : `+${dial}${national.replace(/^0+/, '')}`
  const phoneCode = clean(formData, 'phoneCode')
  const password = String(formData.get('password') ?? '')
  const wantsSeller = formData.get('seller') === 'on'

  if (fullName.length < 2) return { ok: false, message: 'Enter your full name.' }
  if (national.length < 6 || national.length > 13) return { ok: false, message: 'Enter your phone number, for example 012 345 678.' }
  if (email && !emailPattern.test(email)) return { ok: false, message: 'That email address does not look right. Leave it empty if you do not have one.' }
  if (password.length < 8) return { ok: false, message: 'Password must be at least 8 characters.' }

  try {
    const data = await api<{ token: string; user: ApiUser }>('post', '/auth/register', {
      name: fullName,
      phone,
      ...(email ? { email } : {}),
      ...(phoneCode ? { phoneCode } : {}),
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
  if (email.length < 3 || !password) {
    return { ok: false, message: 'Enter your phone number or email, and your password.' }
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

export async function forgotPasswordAction(email: string): Promise<{ ok: boolean; message: string }> {
  const value = email.trim().toLowerCase()
  if (value.length < 3) return { ok: false, message: 'Enter your phone number or email address.' }
  try {
    await api('post', '/auth/forgot', { email: value })
    return { ok: true, message: '' }
  } catch (error) {
    return { ok: false, message: message(error, 'We could not send the code. Please try again.') }
  }
}

export async function resetPasswordAction(
  email: string,
  code: string,
  password: string,
): Promise<{ ok: boolean; message: string }> {
  try {
    await api('post', '/auth/reset', { email: email.trim().toLowerCase(), code: code.trim(), password })
    return { ok: true, message: '' }
  } catch (error) {
    return { ok: false, message: message(error, 'We could not reset your password. Please try again.') }
  }
}

export type AuthConfig = { telegramBot: string | null; googleClientId: string | null; requirePhoneVerification: boolean }

export async function getAuthConfig(): Promise<AuthConfig> {
  try {
    return await api<AuthConfig>('get', '/auth/config')
  } catch {
    return { telegramBot: null, googleClientId: null, requirePhoneVerification: false }
  }
}

export async function googleLoginAction(credential: string): Promise<AuthActionResult> {
  try {
    const data = await api<{ token: string; user: ApiUser }>('post', '/auth/google', { credential })
    setToken(data.token)
    return { ok: true, user: toUserView(data.user) }
  } catch (error) {
    return { ok: false, message: message(error, 'Google sign-in did not work. Please try again.') }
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
