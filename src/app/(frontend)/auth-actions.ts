'use server'

import { appAuth, type ProfilePatch } from '@/lib/app-auth'
import type { AppUserView } from '@/lib/auth-types'

export type AuthActionResult =
  | { ok: true; user: AppUserView }
  | { ok: false; message: string }

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const clean = (formData: FormData, field: string) =>
  String(formData.get(field) ?? '').trim()

const messageFromError = (error: unknown, fallback: string) => {
  if (error instanceof Error && error.message) {
    return error.message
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
    const user = await appAuth.signUp({ fullName, email, password, accountType })
    return { ok: true, user }
  } catch (error) {
    return {
      ok: false,
      message: messageFromError(error, 'We could not create your account. Please try again.'),
    }
  }
}

export async function loginAction(formData: FormData): Promise<AuthActionResult> {
  const email = clean(formData, 'email').toLowerCase()
  const password = String(formData.get('password') ?? '')

  if (!emailPattern.test(email) || !password) {
    return { ok: false, message: 'Enter your email and password.' }
  }

  try {
    const user = await appAuth.login({ email, password })
    return { ok: true, user }
  } catch (error) {
    return {
      ok: false,
      message: messageFromError(error, 'We could not sign you in. Please try again.'),
    }
  }
}

export async function logoutAction(): Promise<{ ok: true }> {
  await appAuth.logout()
  return { ok: true }
}

export async function currentUserAction(): Promise<AppUserView | null> {
  return appAuth.currentUser()
}

export async function updateProfileAction(patch: ProfilePatch): Promise<AuthActionResult> {
  try {
    const user = await appAuth.currentUser()
    if (!user) return { ok: false, message: 'Sign in to update your profile.' }
    if (patch.fullName !== undefined && patch.fullName.trim().length < 2) {
      return { ok: false, message: 'Full name must be at least 2 characters.' }
    }
    const updated = await appAuth.updateProfile(String(user.id), patch)
    return { ok: true, user: updated }
  } catch (error) {
    return {
      ok: false,
      message: messageFromError(error, 'We could not save your profile changes.'),
    }
  }
}
