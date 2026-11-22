'use server'

import { appAuth } from '@/lib/app-auth'
import type { AppUserView } from '@/lib/auth-types'
import { expressAuth } from '@/lib/express-auth'

export type AuthActionResult =
  | { ok: true; user: AppUserView }
  | { ok: false; message: string }

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const auth = () => (process.env.AUTH_PROVIDER === 'express' ? expressAuth : appAuth)

const clean = (formData: FormData, field: string) =>
  String(formData.get(field) ?? '').trim()

const messageFromError = (error: unknown, fallback: string) => {
  if (error && typeof error === 'object') {
    const data = error as { message?: unknown; name?: unknown }
    if (data.name === 'ExpressAuthError' && typeof data.message === 'string') return data.message
    if (data.name === 'AuthenticationError') return 'The email or password is incorrect.'
    if (typeof data.message === 'string' && /duplicate|unique|already/i.test(data.message)) {
      return 'An account with this email already exists.'
    }
  }
  return fallback
}

export async function createAccountAction(formData: FormData): Promise<AuthActionResult> {
  const fullName = clean(formData, 'fullName')
  const email = clean(formData, 'email').toLowerCase()
  const password = String(formData.get('password') ?? '')
  const accountType = formData.get('seller') === 'on' ? 'seller' : 'customer'

  if (fullName.length < 2) return { ok: false, message: 'Enter your full name.' }
  if (!emailPattern.test(email)) return { ok: false, message: 'Enter a valid email address.' }
  if (password.length < 8) return { ok: false, message: 'Password must be at least 8 characters.' }

  try {
    const user = await auth().signUp({ fullName, email, password, accountType })
    return { ok: true, user }
  } catch (error) {
    return { ok: false, message: messageFromError(error, 'We could not create your account. Please try again.') }
  }
}

export async function loginAction(formData: FormData): Promise<AuthActionResult> {
  const email = clean(formData, 'email').toLowerCase()
  const password = String(formData.get('password') ?? '')

  if (!emailPattern.test(email) || !password) {
    return { ok: false, message: 'Enter your email and password.' }
  }

  try {
    const user = await auth().login({ email, password })
    return { ok: true, user }
  } catch (error) {
    return { ok: false, message: messageFromError(error, 'We could not sign you in. Please try again.') }
  }
}

export async function logoutAction(): Promise<{ ok: true }> {
  await auth().logout()
  return { ok: true }
}

export async function currentUserAction(): Promise<AppUserView | null> {
  return auth().currentUser()
}